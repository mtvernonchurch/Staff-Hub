import { describe, expect, it } from "vitest";
import type { StaffChatEvent } from "@/lib/chat/notifier";
import { MemoryStore } from "@/lib/data/memory-store";
import { createSeed } from "@/lib/data/mock-data";
import { finishMeeting, updateMeeting } from "@/lib/services/hub";
import { meetingCells, toMeeting } from "@/lib/sheets/mappers";
import { COLUMNS } from "@/lib/sheets/schema";

const today = new Date("2026-11-22T18:00:00Z");

async function setup() {
  const store = new MemoryStore(createSeed(today));
  const staff = await store.listStaff();
  return {
    store,
    avery: staff.find((person) => person.name === "Avery Quinn")!, // admin
    blake: staff.find((person) => person.name === "Blake Nguyen")!, // staff
  };
}

describe("speaker and host", () => {
  it("are saved on the meeting by an admin", async () => {
    const { store, avery } = await setup();
    await updateMeeting({ store, actor: avery, today }, "mtg_monday", { speaker: "  Pastor Mike  ", host: "Lauren. Three announcements." });
    const meeting = (await store.getMeeting("mtg_monday"))!;
    expect(meeting.speaker).toBe("Pastor Mike");
    expect(meeting.host).toBe("Lauren. Three announcements.");
  });

  it("can only be changed by an admin, and stay short", async () => {
    const { store, avery, blake } = await setup();
    await expect(updateMeeting({ store, actor: blake, today }, "mtg_monday", { speaker: "Me" })).rejects.toThrow(/Only an admin/);
    await expect(updateMeeting({ store, actor: avery, today }, "mtg_monday", { host: "x".repeat(1001) })).rejects.toThrow(/Host/);
  });

  it("show up in the recap after Announcements", async () => {
    const { store, avery } = await setup();
    await updateMeeting({ store, actor: avery, today }, "mtg_monday", { speaker: "Pastor Mike", host: "Lauren" });
    const events: StaffChatEvent[] = [];
    await finishMeeting({ store, actor: avery, today, chat: { async notify(event) { events.push(event); } } }, "mtg_monday");
    const event = events[0];
    expect(event.type).toBe("meeting.finished");
    const recap = event.type === "meeting.finished" ? event.recap : "";
    expect(recap).toContain("Speaker: Pastor Mike");
    expect(recap).toContain("Host: Lauren");
    expect(recap.indexOf("Speaker:")).toBeGreaterThan(recap.indexOf("Platform"));
  });

  it("live in their own Speaker and Host columns on the Meetings tab", () => {
    expect(COLUMNS.meetings).toContain("Speaker");
    expect(COLUMNS.meetings).toContain("Host");
    const cells = meetingCells({ id: "mtg_1", speaker: "Pastor Mike", host: "Lauren" });
    expect(cells.Speaker).toBe("Pastor Mike");
    expect(cells.Host).toBe("Lauren");
    const meeting = toMeeting({ "Meeting ID": "mtg_1", Speaker: "Pastor Mike" })!;
    expect(meeting.speaker).toBe("Pastor Mike");
    expect(meeting.host).toBe("");
  });
});
