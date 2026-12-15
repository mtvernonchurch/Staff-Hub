import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MemoryStore } from "@/lib/data/memory-store";
import { createSeed } from "@/lib/data/mock-data";
import type { Meeting } from "@/lib/data/types";
import {
  AGENDA_CRON_SCHEDULES,
  AGENDA_CRON_UTC_HOURS,
  agendaRequestDue,
  chicagoClock,
  meetingForAgenda,
  parseAgendaTime,
} from "@/lib/domain/agenda";
import { previewOutbox } from "@/lib/notify/deliver";
import { addAgendaItem, saveAgendaSettings, sendAgendaRequests } from "@/lib/services/agenda";
import type { StaffChatEvent } from "@/lib/chat/notifier";
import { isPublicPath } from "@/proxy";

function meeting(id: string, date: string, status = "Upcoming"): Meeting {
  return {
    id,
    date,
    title: "Weekly Staff Meeting",
    status,
    attendees: "",
    notesBy: "",
    prayer: "",
    wins: "",
    speaker: "",
    host: "",
    lookahead: "",
    care: "",
    notes: "",
    time: "1:00 PM",
  };
}

describe("when the Monday agenda request sends", () => {
  it("covers 10:00 AM Central in both daylight and standard time", () => {
    expect(AGENDA_CRON_UTC_HOURS).toEqual([15, 16]);
    const vercel = JSON.parse(readFileSync("vercel.json", "utf8")) as { crons: { path: string; schedule: string }[] };
    const schedules = vercel.crons.filter((row) => row.path === "/api/agenda-request").map((row) => row.schedule);
    expect(schedules).toEqual([...AGENDA_CRON_SCHEDULES]);
    expect(isPublicPath("/api/agenda-request")).toBe(true);
  });

  it("sends at 10:00 AM during daylight time, and not an hour earlier", () => {
    // Monday 15 June 2026, CDT (UTC-5). 15:00 UTC is 10:00 AM. 14:00 UTC is 9:00 AM.
    const ten = chicagoClock(new Date("2026-06-15T15:00:00Z"));
    const nine = chicagoClock(new Date("2026-06-15T14:00:00Z"));
    expect(ten).toMatchObject({ weekday: "Mon", hour: 10, minute: 0 });
    expect(nine).toMatchObject({ weekday: "Mon", hour: 9, minute: 0 });
    expect(agendaRequestDue(ten, { enabled: true, sendHour: 10, sendMinute: 0, alreadySent: false })).toBe(true);
    expect(agendaRequestDue(nine, { enabled: true, sendHour: 10, sendMinute: 0, alreadySent: false })).toBe(false);
  });

  it("sends at 10:00 AM during standard time, when 15:00 UTC is still 9:00 AM", () => {
    // Monday 12 January 2026, CST (UTC-6).
    const nine = chicagoClock(new Date("2026-01-12T15:00:00Z"));
    const ten = chicagoClock(new Date("2026-01-12T16:00:00Z"));
    expect(nine).toMatchObject({ weekday: "Mon", hour: 9 });
    expect(ten).toMatchObject({ weekday: "Mon", hour: 10 });
    expect(agendaRequestDue(nine, { enabled: true, sendHour: 10, sendMinute: 0, alreadySent: false })).toBe(false);
    expect(agendaRequestDue(ten, { enabled: true, sendHour: 10, sendMinute: 0, alreadySent: false })).toBe(true);
  });

  it("uses daylight time the Monday after the spring change, and standard time after the fall change", () => {
    // DST starts Sunday 8 March 2026. Monday 9 March is CDT: 15:00 UTC is 10:00 AM.
    const spring = chicagoClock(new Date("2026-03-09T15:00:00Z"));
    expect(spring).toMatchObject({ weekday: "Mon", hour: 10 });
    expect(agendaRequestDue(spring, { enabled: true, sendHour: 10, sendMinute: 0, alreadySent: false })).toBe(true);
    // DST ends Sunday 1 November 2026. Monday 2 November is CST: 16:00 UTC is 10:00 AM, 15:00 UTC is 9:00 AM.
    const fallEarly = chicagoClock(new Date("2026-11-02T15:00:00Z"));
    const fall = chicagoClock(new Date("2026-11-02T16:00:00Z"));
    expect(fallEarly).toMatchObject({ weekday: "Mon", hour: 9 });
    expect(fall).toMatchObject({ weekday: "Mon", hour: 10 });
    expect(agendaRequestDue(fallEarly, { enabled: true, sendHour: 10, sendMinute: 0, alreadySent: false })).toBe(false);
    expect(agendaRequestDue(fall, { enabled: true, sendHour: 10, sendMinute: 0, alreadySent: false })).toBe(true);
  });

  it("sends once, stays quiet when it is off, and waits for a later send time", () => {
    const ten = chicagoClock(new Date("2026-06-15T15:00:00Z"));
    expect(agendaRequestDue(ten, { enabled: true, sendHour: 10, sendMinute: 0, alreadySent: true })).toBe(false);
    expect(agendaRequestDue(ten, { enabled: false, sendHour: 10, sendMinute: 0, alreadySent: false })).toBe(false);
    expect(agendaRequestDue(ten, { enabled: true, sendHour: 11, sendMinute: 0, alreadySent: false })).toBe(false);
    const tuesday = chicagoClock(new Date("2026-06-16T15:00:00Z"));
    expect(tuesday.weekday).toBe("Tue");
    expect(agendaRequestDue(tuesday, { enabled: true, sendHour: 10, sendMinute: 0, alreadySent: false })).toBe(false);
    expect(parseAgendaTime("")).toEqual({ hour: 10, minute: 0 });
    expect(parseAgendaTime("8:30 AM")).toEqual({ hour: 8, minute: 30 });
    expect(parseAgendaTime("13:15")).toEqual({ hour: 13, minute: 15 });
  });
});

describe("which meeting an agenda item belongs to", () => {
  const monday = new Date(Date.UTC(2026, 5, 15));

  it("uses today's meeting while it is still open", () => {
    const rows = [meeting("today", "6/15/2026"), meeting("next", "6/22/2026")];
    expect(meetingForAgenda(rows, monday)?.id).toBe("today");
  });

  it("uses the next open meeting when today is not a meeting day", () => {
    const wednesday = new Date(Date.UTC(2026, 5, 17));
    const rows = [meeting("last", "6/15/2026", "Done"), meeting("next", "6/22/2026")];
    expect(meetingForAgenda(rows, wednesday)?.id).toBe("next");
  });

  it("skips today's meeting once it is marked complete", () => {
    const rows = [meeting("today", "6/15/2026", "Done"), meeting("next", "6/22/2026")];
    expect(meetingForAgenda(rows, monday)?.id).toBe("next");
  });

  it("follows a meeting that was moved off Monday", () => {
    const rows = [meeting("moved", "6/16/2026")];
    expect(meetingForAgenda(rows, monday)?.id).toBe("moved");
  });
});

describe("sending and saving agenda items", () => {
  const mondayMorning = new Date("2026-11-23T16:00:00Z");

  it("asks each active staff member once, and a second run does nothing", async () => {
    const store = new MemoryStore(createSeed(mondayMorning));
    const events: StaffChatEvent[] = [];
    const first = await sendAgendaRequests(store, mondayMorning, { async notify(event) { events.push(event); } });
    expect(first.sent).toBe(true);
    expect(first.people).toBeGreaterThan(0);
    expect(previewOutbox().some((row) => row.path === "/meetings/agenda")).toBe(true);
    expect(events[0]?.type).toBe("agenda.requested");
    const again = await sendAgendaRequests(store, new Date("2026-11-23T17:00:00Z"), { async notify(event) { events.push(event); } });
    expect(again.sent).toBe(false);
    expect(events).toHaveLength(1);
  });

  it("does not send before the chosen time", async () => {
    const store = new MemoryStore(createSeed(mondayMorning));
    await saveAgendaSettings(store, { enabled: true, time: "11:00 AM" });
    const early = await sendAgendaRequests(store, mondayMorning, { async notify() {} });
    expect(early.sent).toBe(false);
  });

  it("attaches a staff member's item to today's open meeting", async () => {
    const store = new MemoryStore(createSeed(mondayMorning));
    const blake = (await store.listStaff()).find((person) => person.name === "Blake Nguyen")!;
    const item = await addAgendaItem(
      { store, actor: blake, today: mondayMorning },
      { title: "Student night", details: "Need two more adults.", owner: "Blake Nguyen" },
    );
    const monday = (await store.listMeetings()).find((row) => row.id === "mtg_monday");
    expect(item.meetingId).toBe(monday?.id);
    expect((await store.listAgendaItems()).map((row) => row.title)).toContain("Student night");
  });
});
