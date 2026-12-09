import type { Meeting } from "@/lib/data/types";
import { addUtcDays, formatFriendly, parseSheetDate } from "@/lib/domain/dates";
import { HubError } from "@/lib/hub-error";

/** The staff meeting's usual start time. A meeting without a time saved means this. */
export const DEFAULT_MEETING_TIME = "1:00 PM";

/**
 * Turns a time from the form ("13:00", from a time box) or the sheet ("1:00 PM")
 * into how the sheet keeps it: "1:00 PM". Blank means the usual time.
 */
export function toMeetingTime(value: string): string {
  const text = value.trim();
  if (!text) return DEFAULT_MEETING_TIME;
  const box = /^(\d{1,2}):(\d{2})$/.exec(text);
  if (box) {
    const hour = Number(box[1]);
    const minute = Number(box[2]);
    if (hour > 23 || minute > 59) throw new HubError("Pick a real time for the meeting.");
    return `${hour % 12 || 12}:${box[2]} ${hour < 12 ? "AM" : "PM"}`;
  }
  const words = /^(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?$/i.exec(text);
  if (words) {
    const hour = Number(words[1]);
    const minute = words[2] ?? "00";
    if (hour < 1 || hour > 12 || Number(minute) > 59) throw new HubError("Pick a real time for the meeting.");
    return `${hour}:${minute} ${words[3].toUpperCase()}M`;
  }
  throw new HubError("Pick a real time for the meeting.");
}

/** "1:00 PM" as a time box wants it: "13:00". */
export function toTimeInput(value: string | undefined): string {
  const saved = toMeetingTime(value ?? "");
  const [clock, half] = saved.split(" ");
  const [hour, minute] = clock.split(":").map(Number);
  const twentyFour = half === "PM" ? (hour % 12) + 12 : hour % 12;
  return `${String(twentyFour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** "Tue, Dec 8 at 1:00 PM". */
export function meetingWhen(meeting: Pick<Meeting, "date" | "time">): string {
  return `${formatFriendly(meeting.date)} at ${toMeetingTime(meeting.time ?? "")}`;
}

/**
 * This week's staff meeting, wherever it landed. A meeting today comes first,
 * finished or not. Otherwise the next one in the coming week, so a meeting
 * pushed from Monday to Tuesday (or moved later in the week) is still the one
 * Meeting mode and the live view open. Nothing in the next week means there's
 * no meeting yet, and Meeting mode starts the usual Monday one.
 */
export function pickCurrentMeeting(meetings: Meeting[], today: Date): Meeting | null {
  const dayOf = (meeting: Meeting) => parseSheetDate(meeting.date)?.getTime() ?? Number.NaN;
  const staffFirst = (rows: Meeting[]) => rows.find((meeting) => /staff/i.test(meeting.title)) ?? rows[0] ?? null;
  const start = today.getTime();
  const todays = meetings.filter((meeting) => dayOf(meeting) === start);
  if (todays.length) return staffFirst(todays);
  const weekOut = addUtcDays(today, 7).getTime();
  const coming = meetings
    .filter((meeting) => meeting.status !== "Done" && dayOf(meeting) > start && dayOf(meeting) <= weekOut)
    .sort((a, b) => dayOf(a) - dayOf(b));
  if (!coming.length) return null;
  return staffFirst(coming.filter((meeting) => dayOf(meeting) === dayOf(coming[0])));
}
