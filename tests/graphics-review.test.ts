import { afterEach, describe, expect, it } from "vitest";
import { MemoryStore } from "@/lib/data/memory-store";
import { createSeed } from "@/lib/data/mock-data";
import { graphicsStatusLabel } from "@/lib/domain/graphics-request";
import { deskRows } from "@/lib/domain/request-desk";
import { createGraphicsRequest } from "@/lib/services/desk";
import {
  approveGraphicsRequest,
  requestGraphicsChanges,
  sendGraphicsForReview,
  startGraphicsWork,
  uploadGraphicsDrafts,
  type GraphicsReviewIo,
} from "@/lib/services/graphics-review";
import { buildRawEmail } from "@/lib/notify/email";
import { COLUMNS, WRITABLE_TABS } from "@/lib/sheets/schema";

const today = new Date("2026-12-09T18:00:00Z");

function poster() {
  return new File([new Uint8Array([1, 2, 3, 4])], "poster.png", { type: "image/png" });
}

function harness() {
  const store = new MemoryStore(createSeed(today));
  const published: { month: string; names: string[] }[] = [];
  const sent: { to: string[]; replyTo?: string; subject: string; text: string }[] = [];
  let n = 0;
  const io: GraphicsReviewIo = {
    saveDraft: async (file) => {
      n += 1;
      return { id: `sampledraft${String(n).padStart(8, "0")}abcd`, name: file.name };
    },
    publish: async (files, month) => {
      published.push({ month, names: files.map((file) => file.name) });
      return { url: "https://drive.google.com/drive/folders/1tA05e32_wsldiFaIb-ebhDCI_sufZuH6", sample: true };
    },
    deliver: async (message) => {
      sent.push({ to: message.to, replyTo: message.replyTo, subject: message.subject, text: message.text });
      return { sent: false, failed: false, to: message.to.join(", "), subject: message.subject, text: message.text };
    },
    pageUrl: (id) => `https://staff.example/requests/graphics/${id}`,
    commsInbox: () => "comms@mtvernon.church",
  };
  return { store, io, published, sent };
}

async function cast(store: MemoryStore) {
  const staff = await store.listStaff();
  const person = (name: string) => staff.find((row) => row.name === name)!;
  return { avery: person("Avery Quinn"), blake: person("Blake Nguyen"), dana: person("Dana Ruiz") };
}

describe("graphics review", () => {
  afterEach(() => {
    delete process.env.APPROVER_OVERRIDE_EMAILS;
  });

  it("keeps the new sheet columns on the writable tabs", () => {
    expect(COLUMNS.graphicsRequests).toEqual(
      expect.arrayContaining(["Status", "Approved By", "Approved On", "Final Link", "Change Note", "Review Version"]),
    );
    expect(COLUMNS.graphicsDrafts).toEqual(
      expect.arrayContaining(["Version ID", "Request ID", "Version", "File ID", "File Name", "Uploaded By", "Uploaded At"]),
    );
    expect(WRITABLE_TABS).toContain("Graphics Drafts");
    expect(graphicsStatusLabel("New")).toBe("Received");
  });

  it("walks received, drafts, review, changes, and approval", async () => {
    const { store, io, published, sent } = harness();
    const { avery, blake, dana } = await cast(store);
    const row = await createGraphicsRequest(
      { store, actor: blake, today },
      {
        ministry: "Students",
        needed: ["Graphic"],
        platforms: ["Slides"],
        event: "Jingle Jam",
        eventDate: "12/1/2026",
        neededBy: "12/1/2026",
        description: "A poster with the date.",
        links: "",
      },
    );
    expect(row.status).toBe("Received");
    const desk = deskRows([], [row], [], today).find((item) => item.id === row.id);
    expect(desk?.status).toBe("Received");

    await expect(startGraphicsWork({ store, actor: blake, today }, row.id)).rejects.toThrow(/graphics owner/);
    await expect(uploadGraphicsDrafts({ store, actor: dana, today }, io, row.id, [poster()])).rejects.toThrow(/graphics owner/);
    await expect(sendGraphicsForReview({ store, actor: avery, today }, io, row.id)).rejects.toThrow(/while it is in progress/);
    await expect(approveGraphicsRequest({ store, actor: blake, today }, io, row.id)).rejects.toThrow(/not waiting for a review/);

    await startGraphicsWork({ store, actor: avery, today }, row.id);
    await expect(sendGraphicsForReview({ store, actor: avery, today }, io, row.id)).rejects.toThrow(/Upload a draft/);
    await uploadGraphicsDrafts({ store, actor: avery, today }, io, row.id, [poster()]);
    const review = await sendGraphicsForReview({ store, actor: avery, today }, io, row.id);
    expect(review.subject).toBe("Graphics ready for review: Jingle Jam");
    expect(review.text).toContain(`https://staff.example/requests/graphics/${row.id}`);
    expect(review.text).toContain("do not approve anything by themselves");
    expect(review.text).not.toMatch(/approve=|token=/);
    expect(sent.at(-1)?.to).toEqual(["blake@mtvernon.church"]);
    expect(published).toHaveLength(0);

    await expect(requestGraphicsChanges({ store, actor: dana, today }, io, row.id, "Make the date bigger")).rejects.toThrow(/APPROVER_OVERRIDE_EMAILS/);
    await expect(requestGraphicsChanges({ store, actor: blake, today }, io, row.id, "  ")).rejects.toThrow(/Add a note/);
    await expect(approveGraphicsRequest({ store, actor: avery, today }, io, row.id)).rejects.toThrow(/APPROVER_OVERRIDE_EMAILS/);
    expect(published).toHaveLength(0);

    const changes = await requestGraphicsChanges({ store, actor: blake, today }, io, row.id, "Make the date bigger");
    expect(changes.subject).toBe("Graphics changes requested: Jingle Jam");
    expect(changes.text).toContain("Make the date bigger");
    expect(sent.at(-1)?.to).toEqual(["comms@mtvernon.church"]);
    expect(sent.at(-1)?.replyTo).toBe("blake@mtvernon.church");
    await expect(sendGraphicsForReview({ store, actor: avery, today }, io, row.id)).rejects.toThrow(/new version/);

    await uploadGraphicsDrafts({ store, actor: avery, today }, io, row.id, [poster()]);
    await sendGraphicsForReview({ store, actor: avery, today }, io, row.id);
    const versions = await store.listGraphicsVersions(row.id);
    expect(new Set(versions.map((item) => item.version))).toEqual(new Set([1, 2]));
    expect(versions.every((item) => item.uploadedBy === "Avery Quinn" && item.uploadedAt)).toBe(true);

    const finalMail = await approveGraphicsRequest({ store, actor: blake, today }, io, row.id);
    expect(finalMail.subject).toBe("Final graphics: Jingle Jam");
    expect(finalMail.text).toContain("2026-12");
    expect(finalMail.text).toContain("sample save");
    expect(sent.at(-1)?.to).toEqual(["blake@mtvernon.church", "comms@mtvernon.church"]);
    expect(published).toEqual([{ month: "2026-12", names: ["poster.png"] }]);
    const saved = (await store.listGraphicsRequests()).find((item) => item.id === row.id);
    expect(saved?.status).toBe("Approved");
    expect(saved?.approvedBy).toBe("Blake Nguyen");
    expect(saved?.approvedOn).toBeTruthy();
    expect(saved?.finalLink).toContain("2026-12");
    expect(saved?.finalLink).toContain("sample");
    const finished = deskRows([], [saved!], [], today).find((item) => item.id === row.id);
    expect(finished?.finished).toBe(true);
    expect(finished?.status).toBe("Approved");
  });

  it("lets an override address approve, and still refuses everyone else", async () => {
    const { store, io, published } = harness();
    const { avery, blake, dana } = await cast(store);
    const row = await createGraphicsRequest(
      { store, actor: blake, today },
      {
        ministry: "Students",
        needed: ["Graphic"],
        platforms: ["Slides"],
        event: "Jingle Jam",
        eventDate: "12/1/2026",
        neededBy: "12/1/2026",
        description: "A poster with the date.",
        links: "",
      },
    );
    await startGraphicsWork({ store, actor: avery, today }, row.id);
    await uploadGraphicsDrafts({ store, actor: avery, today }, io, row.id, [poster()]);
    await sendGraphicsForReview({ store, actor: avery, today }, io, row.id);
    process.env.APPROVER_OVERRIDE_EMAILS = "dana@mtvernon.church";
    const mail = await approveGraphicsRequest({ store, actor: dana, today }, io, row.id);
    expect(mail.subject).toBe("Final graphics: Jingle Jam");
    expect(published).toHaveLength(1);
    expect((await store.listGraphicsRequests()).find((item) => item.id === row.id)?.approvedBy).toBe("Dana Ruiz");
  });

  it("puts the preview image in the email instead of a public link", () => {
    const raw = buildRawEmail({
      from: "hub@mtvernon.church",
      fromName: "MV Staff Hub",
      to: "blake@mtvernon.church",
      subject: "Graphics ready for review: Jingle Jam",
      text: "The latest image is attached to this email.",
      html: '<img src="cid:draft@mvstaffhub" alt="Draft preview">',
      inlineImage: { filename: "poster.png", type: "image/png", bytes: Buffer.from("png"), cid: "draft@mvstaffhub" },
    });
    const text = Buffer.from(raw, "base64url").toString("utf8");
    expect(text).toContain("Content-ID: <draft@mvstaffhub>");
    expect(text).toContain('Content-Disposition: inline; filename="poster.png"');
    expect(text).not.toContain("https://drive.google.com");
  });
});
