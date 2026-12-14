import type { Meeting } from "@/lib/data/types";
import { parseSheetDate } from "@/lib/domain/dates";
import { HubError } from "@/lib/hub-error";

/** Hub Settings. Blank means the Monday request is on. */
export const AGENDA_ENABLED_SETTING = "Agenda Request";
/** Hub Settings. Blank means 10:00 AM America/Chicago. */
export const AGENDA_TIME_SETTING = "Agenda Request Time";
/** Hub Settings. The meeting id the request already went out for. */
export const AGENDA_SENT_SETTING = "Agenda Request Sent";

/**
 * Vercel cron is UTC and has no timezone. 10:00 AM Central is 15:00 UTC during
 * daylight time and 16:00 UTC during standard time. The job runs each hour from
 * 12:00 through 18:00 UTC on Monday so both of those hours are included, and a
 * send time moved earlier or later in the morning still goes out the same day.
 * The handler sends once, on the first run at or after the chosen Chicago time.
 */
export const AGENDA_CRON_UTC_HOURS = [12, 13, 14, 15, 16, 17, 18] as const;
export const AGENDA_CRON_SCHEDULE = "0 12-18 * * 1";

export type ChicagoClock = {
  year: number;
  month: number;
  day: number;
  weekday: string;
  hour: number;
  minute: number;
};

/** The clock in Columbus, including the daylight-saving offset for that instant. */
export function chicagoClock(now: Date): ChicagoClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return {
    year: Number(read("year")),
    month: Number(read("month")),
    day: Number(read("day")),
    weekday: read("weekday"),
    hour: Number(read("hour")),
    minute: Number(read("minute")),
  };
}

/** "10:00", "10:00 AM", or blank. Blank is the usual 10:00 AM. */
export function parseAgendaTime(value: string): { hour: number; minute: number } {
  const text = value.trim();
  if (!text) return { hour: 10, minute: 0 };
  const clock = /^(\d{1,2}):(\d{2})$/.exec(text);
  if (clock) {
    const hour = Number(clock[1]);
    const minute = Number(clock[2]);
    if (hour > 23 || minute > 59) throw new HubError("Pick a real time for the agenda request.");
    return { hour, minute };
  }
  const words = /^(\d{1,2}):(\d{2})\s*([ap])\.?m\.?$/i.exec(text);
  if (!words) throw new HubError("Pick a real time for the agenda request.");
  const hour12 = Number(words[1]);
  const minute = Number(words[2]);
  if (hour12 < 1 || hour12 > 12 || minute > 59) throw new HubError("Pick a real time for the agenda request.");
  const hour = words[3].toLowerCase() === "p" ? (hour12 % 12) + 12 : hour12 % 12;
  return { hour, minute };
}

/** How the sheet stores the time, such as "10:00 AM". */
export function formatAgendaTime(time: { hour: number; minute: number }): string {
  const hour12 = time.hour % 12 || 12;
  const minute = String(time.minute).padStart(2, "0");
  return `${hour12}:${minute} ${time.hour < 12 ? "AM" : "PM"}`;
}

/** A blank setting is on. Off, false, or no turns the Monday request off. */
export function agendaEnabled(value: string | undefined): boolean {
  const text = (value ?? "").trim().toLowerCase();
  if (!text) return true;
  return text !== "off" && text !== "false" && text !== "no";
}

/**
 * Whether this instant should send the weekly request. Monday in Chicago, at
 * or after the chosen time, and not if this meeting's request already went out.
 */
export function agendaRequestDue(
  clock: ChicagoClock,
  options: { enabled: boolean; sendHour: number; sendMinute: number; alreadySent: boolean },
): boolean {
  if (!options.enabled || options.alreadySent) return false;
  if (clock.weekday !== "Mon") return false;
  return clock.hour * 60 + clock.minute >= options.sendHour * 60 + options.sendMinute;
}

function staffFirst(rows: Meeting[]): Meeting | null {
  return rows.find((meeting) => /staff/i.test(meeting.title)) ?? rows[0] ?? null;
}

/**
 * Where a new agenda item goes. Today's meeting while it is still open.
 * Otherwise the next meeting that is not marked complete, including one that
 * was moved off Monday. Expects `today` as a Chicago calendar date (UTC midnight).
 */
export function meetingForAgenda(meetings: Meeting[], today: Date): Meeting | null {
  const dayOf = (meeting: Meeting) => parseSheetDate(meeting.date)?.getTime() ?? Number.NaN;
  const open = (meeting: Meeting) => meeting.status.trim().toLowerCase() !== "done";
  const start = today.getTime();
  const todays = meetings.filter((meeting) => open(meeting) && dayOf(meeting) === start);
  if (todays.length) return staffFirst(todays);
  const upcoming = meetings.filter((meeting) => open(meeting) && dayOf(meeting) > start).sort((a, b) => dayOf(a) - dayOf(b));
  if (!upcoming.length) return null;
  const first = dayOf(upcoming[0]);
  return staffFirst(upcoming.filter((meeting) => dayOf(meeting) === first));
}
