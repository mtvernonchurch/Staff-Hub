import { describe, expect, it, vi } from "vitest";
import { spotsLeft } from "@/components/announcement-spots";
import { MemoryStore } from "@/lib/data/memory-store";
import { createSeed } from "@/lib/data/mock-data";
import type { Announcement } from "@/lib/data/types";
import { CHANNEL_SPOTS, fullChannels, fullMessage } from "@/lib/domain/channels";
import { graphicId, graphicLink, graphicSrc } from "@/lib/domain/graphics";
import { createAnnouncement, updateAnnouncement } from "@/lib/services/hub";

const today = new Date(Date.UTC(2026, 11, 7)); // Mon, Dec 7, 2026
const seed = createSeed(today);
const admin = seed.staff.find((row) => row.name === "Avery Quinn")!;

function row(id: string, channels: string): Announcement {
  return { id, date: "", event: id, kind: "", owner: "", announcedWhere: "", details: "", link: "", audience: "", meetingId: "m1", ministry: "", channels };
}

describe("weekly spots", () => {
  it("are 2 stage, 3 newsletter, and 4 social", () => {
    expect(CHANNEL_SPOTS).toEqual({ Platform: 2, "The Weekly": 3, Social: 4 });
  });

  it("know which channels are full, not counting the one being edited", () => {
    const week = [row("a", "Platform, Social"), row("b", "Platform"), row("c", "The Weekly")];
    expect(fullChannels(week, ["Platform", "The Weekly", "Social"])).toEqual(["Platform"]);
    expect(fullChannels(week, ["Platform"], "b")).toEqual([]);
    expect(spotsLeft(week)).toEqual({ Platform: 0, "The Weekly": 2, Social: 3 });
    expect(spotsLeft(week, "a")).toEqual({ Platform: 1, "The Weekly": 2, Social: 4 });
    expect(fullMessage(["Platform"])).toBe("Platform (stage) already has its 2 announcements this week. Remove one, or pick another channel.");
    expect(fullMessage(["Platform", "Social"])).toContain("Platform (stage) already has its 2 and Social (social) already has its 4");
  });
});

describe("adding announcements", () => {
  const base = { event: "Christmas Eve", details: "Two services.", date: "", ministry: "", channels: ["Platform"], meetingId: "mtg_monday" };

  it("allow no date, default to Church-wide, and skip where, kind and audience", async () => {
    const store = new MemoryStore(createSeed(today));
    const added = await createAnnouncement({ store, actor: admin, today }, base);
    expect(added).toMatchObject({ date: "", ministry: "Church-wide", kind: "", announcedWhere: "", audience: "", channels: "Platform", meetingId: "mtg_monday" });
    const dated = await createAnnouncement({ store, actor: admin, today }, { ...base, event: "Kids Christmas party", date: "2026-12-13", ministry: "Kids", channels: ["Social"] });
    expect(dated).toMatchObject({ date: "12/13/2026", ministry: "Kids" });
  });

  it("refuse a full channel and save no graphic for it", async () => {
    const store = new MemoryStore(createSeed(today));
    // The sample week already has one Platform announcement.
    await createAnnouncement({ store, actor: admin, today }, base);
    const saveGraphic = vi.fn(async () => graphicLink("sample0123456789ab"));
    await expect(createAnnouncement({ store, actor: admin, today }, { ...base, event: "Third stage", saveGraphic })).rejects.toThrow(/Platform \(stage\) already has its 2/);
    expect(saveGraphic).not.toHaveBeenCalled();
    const withGraphic = await createAnnouncement({ store, actor: admin, today }, { ...base, event: "Newsletter one", channels: ["The Weekly"], saveGraphic });
    expect(saveGraphic).toHaveBeenCalledTimes(1);
    expect(withGraphic.link).toBe("https://drive.google.com/file/d/sample0123456789ab/view");
  });

  it("let social take 4 a week", async () => {
    const store = new MemoryStore(createSeed(today));
    for (const name of ["one", "two", "three"]) {
      await createAnnouncement({ store, actor: admin, today }, { ...base, event: name, channels: ["Social"] });
    }
    await expect(createAnnouncement({ store, actor: admin, today }, { ...base, event: "five", channels: ["Social"] })).rejects.toThrow(/Social \(social\) already has its 4/);
  });

  it("check spots when a channel is switched on later", async () => {
    const store = new MemoryStore(createSeed(today));
    await createAnnouncement({ store, actor: admin, today }, base);
    const loose = await createAnnouncement({ store, actor: admin, today }, { ...base, event: "Not placed yet", channels: [] });
    await expect(updateAnnouncement({ store, actor: admin, today }, loose.id, { channels: "Platform" })).rejects.toThrow(/already has its 2/);
    await updateAnnouncement({ store, actor: admin, today }, loose.id, { channels: "The Weekly" });
    expect((await store.listAnnouncements()).find((item) => item.id === loose.id)?.channels).toBe("The Weekly");
  });
});

describe("graphic links", () => {
  it("are normal Drive links the hub shows through its own address", () => {
    const link = graphicLink("1AbCdEfGhIjKlMn");
    expect(graphicId(link)).toBe("1AbCdEfGhIjKlMn");
    expect(graphicSrc(link)).toBe("/api/graphics/1AbCdEfGhIjKlMn");
    expect(graphicSrc("https://example.com/flyer.png")).toBe("");
  });
});
