import { describe, expect, it } from "vitest";
import { MemoryStore } from "@/lib/data/memory-store";
import { createSeed } from "@/lib/data/mock-data";
import type { Meeting } from "@/lib/data/types";
import { DEFAULT_MEETING_TIME, meetingWhen, pickCurrentMeeting, toMeetingTime, toTimeInput } from "@/lib/domain/meeting-time";
import { noticesFor, type HubEvent } from "@/lib/notify/events";
import { createMeeting, ensureCurrentMeeting, updateMeeting } from "@/lib/services/hub";

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
function meeting(id: string, date: string, extra: Partial<Meeting> = {}): Meeting {
  return {
    id, date, title: "Weekly Staff Meeting", status: "Upcoming", attendees: "", notesBy: "",
    prayer: "", wins: "", speaker: "", host: "", lookahead: "", care: "", notes: "", ...extra,
  };
}

describe("Meeting times", () => {
  it("reads a time box or the sheet, and blank means the usual 1:00 PM", () => {
    expect(toMeetingTime("13:00")).toBe("1:00 PM");
    expect(toMeetingTime("09:30")).toBe("9:30 AM");
    expect(toMeetingTime("00:15")).toBe("12:15 AM");
    expect(toMeetingTime("12:00")).toBe("12:00 PM");
    expect(toMeetingTime("2 pm")).toBe("2:00 PM");
    expect(toMeetingTime("10:30 a.m.")).toBe("10:30 AM");
    expect(toMeetingTime("")).toBe(DEFAULT_MEETING_TIME);
    expect(() => toMeetingTime("25:00")).toThrow(/real time/);
    expect(() => toMeetingTime("lunch")).toThrow(/real time/);
  });

  it("fills a time box and reads out the day and time", () => {
    expect(toTimeInput("1:00 PM")).toBe("13:00");
    expect(toTimeInput("9:30 AM")).toBe("09:30");
    expect(toTimeInput("12:00 AM")).toBe("00:00");
    expect(toTimeInput(undefined)).toBe("13:00");
    expect(meetingWhen({ date: "12/8/2026", time: "10:00 AM" })).toBe("Tue, Dec 8 at 10:00 AM");
    expect(meetingWhen({ date: "12/7/2026" })).toBe("Mon, Dec 7 at 1:00 PM");
  });
});

describe("This week's meeting", () => {
  const tuesday = day("2026-12-08");

  it("finds a meeting pushed from Monday to Tuesday, not next Monday's", () => {
    const rows = [meeting("dec7", "12/7/2026", { status: "Done" }), meeting("dec8", "12/8/2026"), meeting("dec14", "12/14/2026")];
    expect(pickCurrentMeeting(rows, tuesday)?.id).toBe("dec8");
  });

  it("on Monday, finds the meeting pushed to later in the week", () => {
    const rows = [meeting("moved", "12/9/2026"), meeting("dec14", "12/14/2026")];
    expect(pickCurrentMeeting(rows, day("2026-12-07"))?.id).toBe("moved");
  });

  it("keeps today's meeting after it's finished, then moves on the next day", () => {
    const rows = [meeting("dec8", "12/8/2026", { status: "Done" }), meeting("dec14", "12/14/2026")];
    expect(pickCurrentMeeting(rows, tuesday)?.id).toBe("dec8");
    expect(pickCurrentMeeting(rows, day("2026-12-09"))?.id).toBe("dec14");
  });

  it("finds a Monday meeting pushed past Monday from earlier in the week", () => {
    const rows = [meeting("pushed", "12/15/2026")];
    expect(pickCurrentMeeting(rows, day("2026-12-10"))?.id).toBe("pushed");
  });

  it("has none when nothing is planned for the coming week", () => {
    expect(pickCurrentMeeting([meeting("later", "12/28/2026")], tuesday)).toBeNull();
    expect(pickCurrentMeeting([meeting("old", "12/1/2026")], tuesday)).toBeNull();
  });

  it("prefers the staff meeting when two land on the same day", () => {
    const rows = [meeting("other", "12/8/2026", { title: "Elders" }), meeting("staff", "12/8/2026")];
    expect(pickCurrentMeeting(rows, tuesday)?.id).toBe("staff");
  });
});

describe("Moving the meeting", () => {
  const today = day("2026-12-08");

  async function setup() {
    const store = new MemoryStore(createSeed(today));
    const staff = await store.listStaff();
    const avery = staff.find((person) => person.name === "Avery Quinn")!;
    const events: HubEvent[] = [];
    const deps = { store, actor: avery, today, notify: (event: HubEvent) => void events.push(event) };
    return { store, staff, avery, events, deps };
  }

  it("saves a new date and time, alerts the staff, and Meeting mode opens it on its new day", async () => {
    const { store, staff, avery, events, deps } = await setup();
    const before = new Set((await store.listMeetings()).map((row) => row.id));
    await createMeeting(deps, { date: "2026-12-07", title: "Pushed Staff Meeting", attendees: "" });
    const created = (await store.listMeetings()).find((row) => !before.has(row.id))!;
    expect(created.time).toBe("1:00 PM");

    await updateMeeting(deps, created.id, { date: "2026-12-08", time: "10:30" });
    const moved = (await store.getMeeting(created.id))!;
    expect(moved.date).toBe("12/8/2026");
    expect(moved.time).toBe("10:30 AM");

    const notices = noticesFor(events.at(-1)!, avery, staff);
    expect(notices.length).toBe(staff.filter((person) => person.active).length - 1);
    expect(notices[0].body).toBe("It's now Tue, Dec 8 at 10:30 AM.");

    const opened = await ensureCurrentMeeting(deps);
    expect(opened.id).toBe(created.id);
  });

  it("doesn't alert anyone when the date and time stay the same", async () => {
    const { store, events, deps } = await setup();
    const before = new Set((await store.listMeetings()).map((row) => row.id));
    await createMeeting(deps, { date: "2026-12-08", time: "13:00", title: "Weekly Staff Meeting", attendees: "" });
    const created = (await store.listMeetings()).find((row) => !before.has(row.id))!;
    await updateMeeting(deps, created.id, { date: "2026-12-08", time: "13:00", notes: "Short one today." });
    expect(events.filter((event) => event.type === "meeting.moved")).toHaveLength(0);
  });

  it("asks for a date and a real time", async () => {
    const { store, deps } = await setup();
    const any = (await store.listMeetings())[0];
    await expect(updateMeeting(deps, any.id, { date: "", time: "13:00" })).rejects.toThrow(/Pick a date/);
    await expect(updateMeeting(deps, any.id, { date: "2026-12-08", time: "99:00" })).rejects.toThrow(/real time/);
  });
});
