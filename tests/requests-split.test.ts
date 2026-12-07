import { describe, expect, it } from "vitest";
import { MemoryStore } from "@/lib/data/memory-store";
import { createSeed } from "@/lib/data/mock-data";
import { awayDayItems } from "@/lib/calendar/items";
import { addUtcDays, formatUsDate } from "@/lib/domain/dates";
import { awayBetween, decidesAway } from "@/lib/domain/desk";
import { allowedRequestStatuses } from "@/lib/domain/permissions";
import { deskRows } from "@/lib/domain/request-desk";
import { socialRequestDraft, socialSummary } from "@/lib/domain/social-request";
import { buildDigest } from "@/lib/notify/digest";
import { noticesFor, type HubEvent } from "@/lib/notify/events";
import { awayApprover, createGraphicsRequest, createTimeAway, decideTimeAway, setAwayApprover } from "@/lib/services/desk";
import { createRequest, createSocialRequest, updateRequest } from "@/lib/services/hub";

const today = new Date(Date.UTC(2026, 11, 7)); // Mon, Dec 7, 2026
const seed = createSeed(today);
const person = (name: string) => seed.staff.find((row) => row.name === name)!;
const avery = person("Avery Quinn"); // admin, the sample time away approver
const harper = person("Harper Diaz"); // admin
const blake = person("Blake Nguyen"); // staff
const frankie = person("Frankie Hale"); // staff, the sample social media owner

function recorder() {
  const events: HubEvent[] = [];
  return { events, notify: (event: HubEvent) => void events.push(event) };
}

describe("social media requests", () => {
  const input = { title: "Jingle Jam this Sunday", ministry: "Kids", platforms: ["Facebook", "Instagram"], postOn: "2026-12-10", copy: "Come sing with the kids at 4 PM.", link: "" };

  it("write up where and when to post it", () => {
    const draft = socialRequestDraft(input, today);
    expect(draft.neededBy).toBe("12/10/2026");
    expect(draft.details).toBe(["Ministry: Kids", "Post on: Thu, Dec 10", "Where: Facebook, Instagram", "What to say: Come sing with the kids at 4 PM."].join("\n"));
    expect(socialSummary(draft.details)).toBe("Facebook, Instagram, post on Thu, Dec 10");
  });

  it("can have no specific date, but needs a place to post and the words", () => {
    const draft = socialRequestDraft({ ...input, postOn: "" }, today);
    expect(draft.neededBy).toBe("");
    expect(draft.details).toContain("Post on: No specific date");
    expect(() => socialRequestDraft({ ...input, platforms: [] }, today)).toThrow(/where it should be posted/);
    expect(() => socialRequestDraft({ ...input, copy: " " }, today)).toThrow(/what the post should say/);
    expect(() => socialRequestDraft({ ...input, postOn: "2026-12-01" }, today)).toThrow(/already passed/);
  });

  it("go to the social media owner, apart from graphics, and move In progress then Done", async () => {
    const store = new MemoryStore(createSeed(today));
    const { events, notify } = recorder();
    const row = await createSocialRequest({ store, actor: blake, notify, today }, { ...input, ministry: "" });
    expect(row.needed).toBe("Social media");
    expect(row.assignedTo).toBe("Frankie Hale");
    const created = noticesFor(events[0], blake, seed.staff);
    expect(created.map((notice) => notice.name)).toEqual(["Frankie Hale"]);
    expect(created[0].title).toBe("Social media request: Jingle Jam this Sunday");

    const rows = deskRows([row], [], [], today);
    expect(rows[0].kind).toBe("social");
    expect(rows[0].when).toBe("post Thu, Dec 10");
    expect(rows[0].waitingOn(frankie)).toBe(true);
    expect(rows[0].waitingOn(avery)).toBe(false);

    expect(allowedRequestStatuses(frankie, row)).toEqual(["In progress", "Done", "Declined"]);
    await updateRequest({ store, actor: frankie, notify, today }, row.id, { status: "In progress" });
    await updateRequest({ store, actor: frankie, notify, today }, row.id, { status: "Done" });
    const posted = noticesFor(events[events.length - 1], frankie, seed.staff);
    expect(posted.map((notice) => notice.name)).toEqual(["Blake Nguyen"]);
    expect(posted[0].title).toBe("Posted: Jingle Jam this Sunday");
  });
});

describe("requests with no specific date", () => {
  it("are allowed for general requests and graphics", async () => {
    const store = new MemoryStore(createSeed(today));
    const general = await createRequest({ store, actor: blake, today }, { title: "Website staff photo", details: "Swap my photo on the staff page.", neededBy: "", link: "", channels: ["Website"] });
    expect(general.neededBy).toBe("");
    const graphics = await createGraphicsRequest({ store, actor: blake, today }, {
      ministry: "Students",
      needed: ["Graphic"],
      platforms: ["Slides"],
      event: "Student ministry logo refresh",
      eventDate: "",
      neededBy: "",
      description: "A cleaner version of the logo for slides.",
      links: "",
    });
    expect(graphics.eventDate).toBe("");
    expect(graphics.neededBy).toBe("");
    const rows = deskRows([general], [graphics], [], today);
    expect(rows.map((row) => row.when)).toEqual(["no set date", "no set date"]);
    expect(rows.every((row) => !row.shortNotice)).toBe(true);
  });
});

describe("time away approval", () => {
  it("goes only to the approver, who is the one to decide", async () => {
    const store = new MemoryStore(createSeed(today));
    expect(await awayApprover({ store })).toBe("Avery Quinn");
    const { events, notify } = recorder();
    const row = await createTimeAway({ store, actor: blake, notify, today }, { kind: "PTO/vacation", start: "2026-12-21", end: "2026-12-23", halfDay: false, notes: "", coverage: "" });
    expect(noticesFor(events[0], blake, seed.staff).map((notice) => notice.name)).toEqual(["Avery Quinn"]);
    await expect(decideTimeAway({ store, actor: harper, today }, row.id, "Approved")).rejects.toThrow(/goes to Avery Quinn/);
    await decideTimeAway({ store, actor: avery, notify, today }, row.id, "Approved");
    expect((await store.listTimeAway()).find((item) => item.id === row.id)?.status).toBe("Approved");
  });

  it("sends the approver's own time away to the other admins, and nobody approves their own", async () => {
    const store = new MemoryStore(createSeed(today));
    const { events, notify } = recorder();
    const row = await createTimeAway({ store, actor: avery, notify, today }, { kind: "Personal", start: "2026-12-28", end: "2026-12-28", halfDay: false, notes: "", coverage: "" });
    expect(noticesFor(events[0], avery, seed.staff).map((notice) => notice.name)).toEqual(["Harper Diaz"]);
    await expect(decideTimeAway({ store, actor: avery, today }, row.id, "Approved")).rejects.toThrow(/Someone else approves/);
    await decideTimeAway({ store, actor: harper, today }, row.id, "Approved");
  });

  it("with no approver set, any other admin decides", async () => {
    expect(decidesAway(harper, { requestedBy: "Blake Nguyen" }, "")).toBe(true);
    expect(decidesAway(blake, { requestedBy: "Casey Brooks" }, "")).toBe(false);
    expect(decidesAway(harper, { requestedBy: "Harper Diaz" }, "")).toBe(false);
    const store = new MemoryStore(createSeed(today));
    await setAwayApprover({ store, actor: harper, today }, "Harper Diaz");
    expect(await awayApprover({ store })).toBe("Harper Diaz");
  });

  it("puts the request on the approver's list and morning summary", () => {
    const pending = seed.timeAway.filter((row) => row.status === "Pending");
    const rows = deskRows([], [], pending, today, { awayApprover: "Avery Quinn" });
    expect(rows[0].handler).toBe("Waiting on Avery Quinn");
    expect(rows[0].waitingOn(avery)).toBe(true);
    expect(rows[0].waitingOn(harper)).toBe(false);
    const digest = buildDigest({ person: harper, today, items: [], requests: [], graphics: [], away: pending, awayApprover: "Avery Quinn" });
    expect(digest).toBeNull();
  });

  it("shows approved time on the calendar, day by day, without the reason", () => {
    const rows = [
      { ...seed.timeAway[0], id: "a1", status: "Approved", start: "12/30/2026", end: "1/2/2027", coverage: "Casey Brooks" },
      { ...seed.timeAway[0], id: "a2", status: "Pending", start: "12/9/2026", end: "12/9/2026" },
    ];
    const december = awayDayItems(rows, new Date(Date.UTC(2026, 11, 1)), new Date(Date.UTC(2026, 11, 31)));
    expect(december.map((item) => item.day)).toEqual(["12/30/2026", "12/31/2026"]);
    expect(december[0]).toMatchObject({ name: "Blake Nguyen is out", time: "All day", location: "Casey Brooks is covering", source: "Away" });
    expect(JSON.stringify(december)).not.toContain("PTO");
    expect(awayBetween(rows, today, addUtcDays(today, 6)).map((row) => row.id)).toEqual([]);
    expect(awayBetween(rows, new Date(Date.UTC(2026, 11, 28)), new Date(Date.UTC(2027, 0, 3))).map((row) => row.id)).toEqual(["a1"]);
    expect(formatUsDate(today)).toBe("12/7/2026");
  });
});
