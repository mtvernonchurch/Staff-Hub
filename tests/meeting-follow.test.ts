import { describe, expect, it } from "vitest";
import { MemoryStore } from "@/lib/data/memory-store";
import { createSeed } from "@/lib/data/mock-data";
import type { ActionItem, Announcement, CareNote, Meeting } from "@/lib/data/types";
import { LIVE_CACHE_SECONDS, LIVE_POLL_MS, liveFollowStatus, toLiveMeeting } from "@/lib/domain/meeting-live-view";
import { updateMeeting } from "@/lib/services/hub";

const today = new Date("2026-11-22T18:00:00Z");

function meeting(overrides: Partial<Meeting> = {}): Meeting {
  return {
    id: "mtg_monday",
    date: "12/14/2026",
    title: "Weekly Staff Meeting",
    status: "Upcoming",
    attendees: "Avery Quinn, Harper Diaz",
    notesBy: "Harper Diaz",
    prayer: "Safe travel.",
    wins: "",
    speaker: "Avery Quinn",
    host: "",
    lookahead: "",
    care: "",
    notes: "Lobby team by Saturday.",
    ...overrides,
  };
}

describe("following a meeting live", () => {
  it("checks for new notes every few seconds, not in a tight loop", () => {
    expect(LIVE_POLL_MS).toBeGreaterThanOrEqual(5_000);
    expect(LIVE_POLL_MS).toBeLessThanOrEqual(15_000);
    expect(LIVE_CACHE_SECONDS).toBeLessThanOrEqual(LIVE_POLL_MS / 1000);
  });

  it("shows a Live badge and who is recording while the meeting is in progress", () => {
    expect(liveFollowStatus(meeting())).toEqual({ live: true, badge: "Live", recorder: "Harper Diaz is recording" });
    expect(liveFollowStatus(meeting({ notesBy: "  " })).recorder).toBe("");
  });

  it("stops calling the meeting live once it is complete", () => {
    expect(liveFollowStatus(meeting({ status: "Done" }))).toEqual({ live: false, badge: "Meeting finished", recorder: "" });
    expect(liveFollowStatus(null).live).toBe(false);
  });

  it("sends followers the notes, tasks, and the name of whoever is recording", () => {
    const tasks: ActionItem[] = [
      {
        id: "ai_lobby",
        action: "Confirm the Sunday lobby team",
        owner: "Jordan Blake",
        due: "12/16/2026",
        status: "Open",
        meetingId: "mtg_monday",
        update: "",
        created: "",
        completedOn: "",
        ministry: "",
      },
      {
        id: "ai_care_call",
        action: "Care note: Call for the Parker family",
        owner: "Blake Nguyen",
        due: "",
        status: "Open",
        meetingId: "mtg_monday",
        update: "",
        created: "",
        completedOn: "",
        ministry: "",
      },
    ];
    const announcements: Announcement[] = [
      {
        id: "ann_thanks",
        date: "12/14/2026",
        event: "Thanksgiving Eve service",
        kind: "",
        owner: "",
        announcedWhere: "",
        details: "",
        link: "",
        audience: "",
        meetingId: "mtg_monday",
        ministry: "Worship",
        channels: "Platform",
      },
    ];
    const careNotes: CareNote[] = [
      {
        id: "care_call",
        meetingId: "mtg_monday",
        person: "the Parker family",
        action: "Call",
        custom: "",
        details: "Check in.",
        assignee: "Blake Nguyen",
        done: false,
        actionItemId: "ai_care_call",
      },
    ];
    const live = toLiveMeeting({ meeting: meeting(), tasks, announcements, careNotes, checkedAt: "2026-12-14T19:00:00.000Z" });
    expect(live.meeting?.notesBy).toBe("Harper Diaz");
    expect(live.meeting?.attendees).toBe("Avery Quinn, Harper Diaz");
    expect(live.meeting?.status).toBe("Upcoming");
    expect(live.meeting?.notes).toBe("Lobby team by Saturday.");
    expect(live.tasks.map((row) => row.action)).toEqual(["Confirm the Sunday lobby team"]);
    expect(live.care.map((row) => row.person)).toEqual(["the Parker family"]);
    expect(live.announcements.map((row) => row.event)).toEqual(["Thanksgiving Eve service"]);
  });
});

describe("who is recording", () => {
  it("remembers the admin who saves prayer, wins, speaker, host, or notes", async () => {
    const store = new MemoryStore(createSeed(today));
    const harper = (await store.listStaff()).find((person) => person.name === "Harper Diaz")!;
    await updateMeeting({ store, actor: harper, today }, "mtg_monday", { prayer: "A quiet Sunday." });
    expect((await store.getMeeting("mtg_monday"))?.notesBy).toBe("Harper Diaz");
    await updateMeeting({ store, actor: harper, today }, "mtg_monday", { wins: "Full lobby team." });
    await updateMeeting({ store, actor: harper, today }, "mtg_monday", { speaker: "Avery Quinn" });
    await updateMeeting({ store, actor: harper, today }, "mtg_monday", { host: "Jordan Blake" });
    await updateMeeting({ store, actor: harper, today }, "mtg_monday", { notes: "Confirm the lobby team." });
    expect((await store.getMeeting("mtg_monday"))?.notesBy).toBe("Harper Diaz");
  });

  it("does not change the recorder when only the title is edited", async () => {
    const store = new MemoryStore(createSeed(today));
    const harper = (await store.listStaff()).find((person) => person.name === "Harper Diaz")!;
    await updateMeeting({ store, actor: harper, today }, "mtg_monday", { title: "Staff meeting" });
    expect((await store.getMeeting("mtg_monday"))?.notesBy).toBe("Avery Quinn");
  });
});
