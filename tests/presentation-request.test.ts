import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { MemoryStore } from "@/lib/data/memory-store";
import { createSeed } from "@/lib/data/mock-data";
import { SheetsStore } from "@/lib/data/sheets-store";
import type { SheetsApi } from "@/lib/sheets/api";
import { columnIndex } from "@/lib/sheets/codec";
import { COLUMNS } from "@/lib/sheets/schema";
import { addUtcDays, formatUsDate, toInputDate } from "@/lib/domain/dates";
import { GRAPHICS_DRAFTS_FOLDER_SETTING, GRAPHICS_FOLDER_SETTING } from "@/lib/graphics/folders";
import {
  LEAD_TIME_WARNING,
  PRESENTATION_FOLDER_SETTING,
  PRESENTATION_MAX_FILE_BYTES,
  PRESENTATION_NOTIFY_SETTING,
  RATE_MESSAGE,
  SPAM_MESSAGE,
  canReviewPresentations,
  checkPresentationFiles,
  createPresentationRateLimit,
  presentationDraft,
  presentationFiles,
  presentationLeadTimeNotice,
  type PresentationFormInput,
} from "@/lib/domain/presentation-request";
import { isPublicPath, proxy } from "@/proxy";
import {
  setPresentationNotifyEmail,
  submitPresentationRequest,
  updatePresentationRequest,
  type PresentationSavedFile,
} from "@/lib/services/presentation-requests";

const today = new Date(Date.UTC(2026, 11, 14));
const seed = createSeed(today);
const person = (name: string) => seed.staff.find((row) => row.name === name)!;
const avery = person("Avery Quinn");
const blake = person("Blake Nguyen");
const harper = person("Harper Diaz");
const frankie = person("Frankie Hale");
const casey = person("Casey Brooks");

function iso(date: Date): string {
  return toInputDate(formatUsDate(date));
}

function sundayOnOrAfter(start: Date, days: number): Date {
  let day = addUtcDays(start, days);
  while (day.getUTCDay() !== 0) day = addUtcDays(day, 1);
  return day;
}

const primary = sundayOnOrAfter(today, 28);
const backup = addUtcDays(primary, 7);
const soon = sundayOnOrAfter(today, 1);

function input(overrides: Partial<PresentationFormInput> = {}): PresentationFormInput {
  return {
    organization: "Harbor Lane Mission",
    contactName: "Quinn Harper",
    contactEmail: "Quinn@HarborLane.example",
    contactPhone: "662-555-0148",
    relationship: "Mission partner",
    relationshipOther: "",
    firstChoice: iso(primary),
    alternateChoice: iso(backup),
    service: "9:00 a.m.",
    asks: ["Stage time"],
    stageMinutes: "4",
    speaker: "Quinn Harper",
    summary: "A short report from the field and one way to pray.",
    nextStep: "Pray for the team by name this month.",
    needs: ["Mic"],
    needsOther: "",
    videoLink: "",
    privacy: true,
    ...overrides,
  };
}

function opened(now: number, age = 5_000): string {
  return String(now - age);
}

describe("presentation lead time", () => {
  const sunday = new Date(Date.UTC(2026, 11, 13));

  it("warns inside 4 weeks and stays quiet on the 28th day", () => {
    expect(presentationLeadTimeNotice([iso(addUtcDays(sunday, 28))], sunday)).toBeNull();
    expect(presentationLeadTimeNotice([iso(addUtcDays(sunday, 27))], sunday)).toBe(LEAD_TIME_WARNING);
    expect(presentationLeadTimeNotice([iso(addUtcDays(sunday, 0))], sunday)).toMatch(/4 weeks/);
    expect(presentationLeadTimeNotice([iso(addUtcDays(sunday, -7))], sunday)).toBeNull();
    expect(presentationLeadTimeNotice(["", iso(addUtcDays(sunday, 21))], sunday)).toMatch(/still send/);
  });

  it("warns when the first choice or the alternate is inside 4 weeks", () => {
    const onTime = presentationDraft(input(), today);
    expect(onTime.shortNotice).toBe(false);
    expect(onTime.firstChoice).toBe(formatUsDate(primary));
    expect(onTime.alternateChoice).toBe(formatUsDate(backup));
    expect(onTime.contactEmail).toBe("quinn@harborlane.example");
    const early = presentationDraft(input({ firstChoice: iso(soon), alternateChoice: iso(addUtcDays(soon, 14)) }), today);
    expect(early.shortNotice).toBe(true);
    const alternateSoon = presentationDraft(input({ firstChoice: iso(primary), alternateChoice: iso(soon) }), today);
    expect(alternateSoon.shortNotice).toBe(true);
    const firstOnly = presentationDraft(input({ alternateChoice: "" }), today);
    expect(firstOnly.alternateChoice).toBe("");
    expect(firstOnly.shortNotice).toBe(false);
  });
});

describe("presentation validation", () => {
  it("rejects a weekday, a past Sunday, and an alternate that matches the first choice", () => {
    expect(() => presentationDraft(input({ firstChoice: "2026-12-16" }), today)).toThrow(/Sunday/);
    expect(() => presentationDraft(input({ firstChoice: "2026-12-06" }), today)).toThrow(/passed/);
    expect(() => presentationDraft(input({ firstChoice: "" }), today)).toThrow(/first choice/i);
    expect(() => presentationDraft(input({ alternateChoice: iso(primary) }), today)).toThrow(/different Sunday/);
    expect(() => presentationDraft(input({ alternateChoice: "2026-12-16" }), today)).toThrow(/Sunday/);
  });

  it("requires the privacy note, a real email, stage minutes, and the Other explanation", () => {
    expect(() => presentationDraft(input({ privacy: false }), today)).toThrow(/children/);
    expect(() => presentationDraft(input({ contactEmail: "not-an-email" }), today)).toThrow(/email/);
    expect(() => presentationDraft(input({ contactPhone: "555" }), today)).toThrow(/phone/);
    expect(() => presentationDraft(input({ asks: [] }), today)).toThrow(/asking for/);
    expect(() => presentationDraft(input({ asks: ["Stage time"], stageMinutes: "" }), today)).toThrow(/minutes/);
    expect(() => presentationDraft(input({ asks: ["Stage time"], speaker: "  " }), today)).toThrow(/who would speak/);
    expect(() => presentationDraft(input({ asks: ["Slide only"], stageMinutes: "", speaker: "" }), today)).not.toThrow();
    expect(() => presentationDraft(input({ relationship: "Other", relationshipOther: "" }), today)).toThrow(/connected/);
    expect(() => presentationDraft(input({ videoLink: "http://example.com/v" }), today)).toThrow(/https/);
  });

  it("checks file type and size before anything is stored", () => {
    expect(() =>
      checkPresentationFiles([{ slot: "logo", name: "mark.png", type: "image/png", size: 1200 }]),
    ).not.toThrow();
    expect(() =>
      checkPresentationFiles([{ slot: "slides", name: "sunday.pptx", type: "application/octet-stream", size: 2000 }]),
    ).not.toThrow();
    expect(() =>
      checkPresentationFiles([{ slot: "logo", name: "mark.exe", type: "application/octet-stream", size: 2000 }]),
    ).toThrow(/PNG, JPG/);
    expect(() =>
      checkPresentationFiles([{ slot: "video", name: "clip.mp4", type: "video/mp4", size: PRESENTATION_MAX_FILE_BYTES + 1 }]),
    ).toThrow(/Paste a link/);
    expect(() =>
      checkPresentationFiles([
        { slot: "logo", name: "a.png", type: "image/png", size: 3 * 1024 * 1024 },
        { slot: "graphic", name: "b.png", type: "image/png", size: 2 * 1024 * 1024 },
      ]),
    ).toThrow(/together are over 4 MB/);
  });
});

describe("presentation spam checks", () => {
  const now = Date.UTC(2026, 11, 14, 15, 0, 0);

  it("stops a honeypot, a fast submit, and a stale form without saving a file", async () => {
    const store = new MemoryStore(createSeed(today));
    const before = (await store.listPresentationRequests()).length;
    const save = vi.fn(async () => "https://drive.google.com/file/d/sample0123456789ab/view");
    const files: PresentationSavedFile[] = [
      { meta: { slot: "logo", name: "mark.png", type: "image/png", size: 100 }, save },
    ];
    await expect(
      submitPresentationRequest({ store, today, now, env: {}, files }, { ...input(), honeypot: "https://spam.example", openedAt: opened(now) }),
    ).rejects.toThrow(SPAM_MESSAGE);
    await expect(
      submitPresentationRequest({ store, today, now, env: {}, files }, { ...input(), honeypot: "", openedAt: opened(now, 500) }),
    ).rejects.toThrow(SPAM_MESSAGE);
    await expect(
      submitPresentationRequest({ store, today, now, env: {}, files }, { ...input(), honeypot: "", openedAt: "" }),
    ).rejects.toThrow(SPAM_MESSAGE);
    expect(save).not.toHaveBeenCalled();
    expect(await store.listPresentationRequests()).toHaveLength(before);
  });

  it("limits five submissions an hour and does not count a validation mistake", async () => {
    const store = new MemoryStore(createSeed(today));
    const rateLimit = createPresentationRateLimit();
    const deps = { store, today, now, ip: "203.0.113.8", rateLimit, env: {} };
    await expect(
      submitPresentationRequest(deps, { ...input({ contactEmail: "nope" }), honeypot: "", openedAt: opened(now) }),
    ).rejects.toThrow(/email/);
    expect(rateLimit.count("203.0.113.8", now)).toBe(0);

    for (let n = 0; n < 5; n += 1) {
      await submitPresentationRequest(deps, { ...input({ organization: `Group ${n}` }), honeypot: "", openedAt: opened(now) });
    }
    await expect(
      submitPresentationRequest(deps, { ...input({ organization: "Group 6" }), honeypot: "", openedAt: opened(now) }),
    ).rejects.toThrow(RATE_MESSAGE);
    expect(rateLimit.count("203.0.113.8", now)).toBe(5);
  });
});

describe("presentation board access and alerts", () => {
  const now = Date.UTC(2026, 11, 14, 15, 0, 0);

  it("opens the board to admins, pastors, and people named in the setting", () => {
    expect(canReviewPresentations(avery, "")).toBe(true);
    expect(canReviewPresentations(harper, "")).toBe(true);
    expect(canReviewPresentations(blake, "")).toBe(true);
    expect(canReviewPresentations(casey, "")).toBe(false);
    expect(canReviewPresentations(frankie, "")).toBe(false);
    expect(canReviewPresentations({ ...blake, active: false }, "")).toBe(false);
    expect(canReviewPresentations(frankie, "Frankie Hale")).toBe(true);
    expect(canReviewPresentations(casey, "casey@mtvernon.church")).toBe(true);
  });

  it("emails only the configured address and still saves a short-notice request", async () => {
    const store = new MemoryStore(createSeed(today));
    const sent: { to: string; body: string }[] = [];
    const save = vi.fn(async (label: string) => {
      expect(label).toMatch(/Harbor Lane/);
      return "https://drive.google.com/file/d/sample0123456789ab/view";
    });
    const row = await submitPresentationRequest(
      {
        store,
        today,
        now,
        env: {},
        files: [{ meta: { slot: "logo", name: "mark.png", type: "image/png", size: 80 }, save }],
        send: async (message) => {
          sent.push({ to: message.to, body: message.body });
        },
      },
      { ...input({ firstChoice: iso(soon), alternateChoice: iso(addUtcDays(soon, 14)) }), honeypot: "", openedAt: opened(now) },
    );
    expect(row.shortNotice).toBe(true);
    expect(row.status).toBe("Submitted");
    expect(presentationFiles(row.files)).toEqual([{ slot: "logo", link: "https://drive.google.com/file/d/sample0123456789ab/view" }]);
    expect(save).toHaveBeenCalledTimes(1);
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe("avery@mtvernon.church");
    expect(sent[0].to).not.toBe(row.contactEmail);
    expect(sent[0].body).toContain(row.contactEmail);
    expect(sent[0].body).toMatch(/does not email/);

    await store.setSetting(PRESENTATION_NOTIFY_SETTING, row.contactEmail);
    const blocked = vi.fn();
    await submitPresentationRequest(
      { store, today, now, env: {}, send: blocked },
      { ...input({ organization: "Second Group" }), honeypot: "", openedAt: opened(now) },
    );
    expect(blocked).not.toHaveBeenCalled();

    await store.setSetting(PRESENTATION_NOTIFY_SETTING, "");
    const fromEnv = vi.fn();
    await submitPresentationRequest(
      { store, today, now, env: { PRESENTATION_NOTIFY_EMAIL: "office@mtvernon.church" }, send: fromEnv },
      { ...input({ organization: "Third Group" }), honeypot: "", openedAt: opened(now) },
    );
    expect(fromEnv).toHaveBeenCalledWith(expect.objectContaining({ to: "office@mtvernon.church" }));
  });

  it("lets a pastor record the approved Sunday and keeps other staff out", async () => {
    const store = new MemoryStore(createSeed(today));
    const row = await submitPresentationRequest(
      { store, today, now, env: {} },
      { ...input(), honeypot: "", openedAt: opened(now) },
    );
    await expect(
      updatePresentationRequest({ store, actor: frankie, today }, row.id, {
        status: "Approved",
        approvedDate: iso(primary),
        approvedMinutes: "4",
        notes: "No",
      }),
    ).rejects.toThrow(/Pastoral Leadership/);
    expect((await store.getPresentationRequest(row.id))?.status).toBe("Submitted");

    await expect(
      updatePresentationRequest({ store, actor: blake, today }, row.id, {
        status: "Approved",
        approvedDate: "",
        approvedMinutes: "",
        notes: "",
      }),
    ).rejects.toThrow(/Sunday/);

    const approved = await updatePresentationRequest({ store, actor: blake, today }, row.id, {
      status: "Approved",
      approvedDate: iso(primary),
      approvedMinutes: "3",
      notes: "Three minutes at the 9:00.",
    });
    expect(approved.status).toBe("Approved");
    expect(approved.approvedMinutes).toBe("3");
    expect(approved.notes).toMatch(/Three minutes/);

    await expect(setPresentationNotifyEmail({ store, actor: blake }, "other@mtvernon.church")).rejects.toThrow(/admin/);
    await setPresentationNotifyEmail({ store, actor: avery }, "");
    expect((await store.listSettings()).find((item) => item.key === PRESENTATION_NOTIFY_SETTING)?.value).toBe("");
  });
});

describe("presentation sheet and public routes", () => {
  it("stores uploads in the graphics folder setting, not the drafts folder", () => {
    expect(PRESENTATION_FOLDER_SETTING).toBe(GRAPHICS_FOLDER_SETTING);
    expect(PRESENTATION_FOLDER_SETTING).not.toBe(GRAPHICS_DRAFTS_FOLDER_SETTING);
  });

  it("creates the Presentation Requests tab and round-trips a row", async () => {
    const fake = new FakeSheets({});
    const store = new SheetsStore(fake);
    const now = Date.UTC(2026, 11, 14, 15, 0, 0);
    await store.setSetting(PRESENTATION_NOTIFY_SETTING, "board@mtvernon.church");
    const sent: string[] = [];
    const row = await submitPresentationRequest(
      {
        store,
        today,
        now,
        env: {},
        send: async (message) => {
          sent.push(message.to);
        },
      },
      { ...input(), honeypot: "", openedAt: opened(now) },
    );
    expect(fake.grids["Presentation Requests"][0]).toEqual([...COLUMNS.presentationRequests]);
    const saved = await store.getPresentationRequest(row.id);
    expect(saved?.organization).toBe("Harbor Lane Mission");
    expect(saved?.service).toBe("9:00 a.m.");
    expect(saved?.asks).toBe("Stage time");
    expect(saved?.shortNotice).toBe(false);
    expect(sent).toEqual(["board@mtvernon.church"]);
    await updatePresentationRequest({ store, actor: avery, today }, row.id, {
      status: "Scheduled",
      approvedDate: iso(primary),
      approvedMinutes: "4",
      notes: "On the run of show.",
    });
    expect((await store.getPresentationRequest(row.id))?.status).toBe("Scheduled");
    expect((await store.getPresentationRequest(row.id))?.firstChoice).toBe(formatUsDate(primary));
  });

  it("reads a tab that still has Sundays and Backup Date without adding new date columns", async () => {
    const fake = new FakeSheets({
      "Presentation Requests": [
        ["Presentation ID", "Organization", "Sundays", "Backup Date", "Status"],
        ["pre_old", "Old Tab Mission", "1/17/2027, 1/24/2027", "", "Submitted"],
        ["pre_backup", "Backup Mission", "2/7/2027", "2/14/2027", "Submitted"],
      ],
    });
    const store = new SheetsStore(fake);
    const comma = await store.getPresentationRequest("pre_old");
    expect(comma?.firstChoice).toBe("1/17/2027");
    expect(comma?.alternateChoice).toBe("1/24/2027");
    const named = await store.getPresentationRequest("pre_backup");
    expect(named?.firstChoice).toBe("2/7/2027");
    expect(named?.alternateChoice).toBe("2/14/2027");
    const headers = fake.grids["Presentation Requests"][0];
    expect(headers).toContain("Sundays");
    expect(headers).toContain("Backup Date");
    expect(headers).not.toContain("First Choice");
    expect(headers).not.toContain("Alternate Choice");
  });

  it("lets the public form and its submit through, and nothing else", () => {
    for (const path of ["/present", "/present/", "/present/thanks", "/api/present", "/api/present/", "/sign-in", "/api/auth/callback", "/api/digest", "/api/agenda-request"]) {
      expect(isPublicPath(path)).toBe(true);
      expect(proxy(new NextRequest(new URL(path, "http://localhost:3000"))).headers.get("location") ?? "").not.toContain("/sign-in");
    }
    for (const path of ["/requests/presentations", "/api/present/upload", "/api/graphics/abc", "/presenter", "/present/thanks/extra"]) {
      expect(isPublicPath(path)).toBe(false);
      const location = proxy(new NextRequest(new URL(path, "http://localhost:3000"))).headers.get("location") ?? "";
      expect(location).toContain("/sign-in");
    }
  });
});

class FakeSheets implements SheetsApi {
  constructor(public grids: Record<string, string[][]>) {}
  async get(tab: string) {
    const grid = this.grids[tab];
    if (!grid) throw new Error(`missing ${tab}`);
    return grid.map((row) => [...row]);
  }
  async appendRows(tab: string, rows: string[][]) {
    this.grids[tab].push(...rows.map((row) => [...row]));
  }
  async ensureTab(tab: string, headers: string[]) {
    if (!this.grids[tab]) this.grids[tab] = [[...headers]];
  }
  async deleteRow() {}
  async updateCells(updates: { range: string; value: string }[]) {
    for (const update of updates) {
      const match = /^'((?:[^']|'')*)'!([A-Z]+)(\d+)$/.exec(update.range);
      if (!match) throw new Error(`bad range ${update.range}`);
      const tab = match[1].replace(/''/g, "'");
      const column = columnIndex(match[2]);
      const rowIndex = Number(match[3]) - 1;
      const row = this.grids[tab][rowIndex] ?? [];
      row[column] = update.value;
      this.grids[tab][rowIndex] = row;
    }
  }
}
