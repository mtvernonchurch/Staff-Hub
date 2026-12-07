import { addUtcDays, formatFriendly, parseSheetDate, toSheetDate } from "@/lib/domain/dates";
import { HubError } from "@/lib/hub-error";

/**
 * Calendar requests: a churchwide event, a ministry event, a room
 * reservation, or a change to something already on the calendar. They go to
 * the Calendar Owner in Hub Settings, who puts them on the Planning Center calendar.
 */
export const CALENDAR_REQUEST_TYPES = ["Churchwide event", "Ministry event", "Room reservation", "Change or cancel"] as const;
export type CalendarRequestType = (typeof CALENDAR_REQUEST_TYPES)[number];

/** The two kinds of new event. Only these ask about the public church calendar. */
export function isNewEvent(type: string): boolean {
  return type === "Churchwide event" || type === "Ministry event";
}
export const CALENDAR_REPEATS = ["Just once", "Every week", "Every other week", "Every month", "Other (see notes)"] as const;
export const PUBLIC_CALENDAR_CHOICES = ["Not sure", "Yes", "No"] as const;

export type CalendarRequestInput = {
  type: string;
  title: string;
  /** yyyy-mm-dd from a date input, or a sheet date. */
  date: string;
  allDay: boolean;
  /** HH:MM from a time input. */
  start: string;
  end: string;
  rooms: string[];
  otherRoom: string;
  repeats: string;
  publicCalendar: string;
  setup: string;
  notes: string;
};

export type CalendarRequestDraft = { title: string; neededBy: string; details: string };

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

function minutes(value: string): number | null {
  const match = TIME.exec(value.trim());
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** "17:30" → "5:30 PM". Anything else comes back as it was. */
export function clockLabel(value: string): string {
  const total = minutes(value);
  if (total === null) return value.trim();
  const hour = Math.floor(total / 60);
  const minute = total % 60;
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return `${twelve}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

function clip(value: string, max: number, label: string): string {
  const trimmed = value.trim();
  if (trimmed.length > max) throw new HubError(`Keep ${label} under ${max.toLocaleString("en-US")} characters.`);
  return trimmed;
}

function oneOf<T extends string>(value: string, allowed: readonly T[], fallback: T): T {
  const match = allowed.find((item) => item === value.trim());
  return match ?? fallback;
}

/** Rooms picked from the list plus any typed in, without repeats. */
export function roomList(picked: string[], typed: string): string[] {
  const all = [...picked, ...typed.split(",")].map((room) => room.replace(/\s+/g, " ").trim()).filter(Boolean);
  const seen = new Set<string>();
  const rooms: string[] = [];
  for (const room of all) {
    const key = room.toLowerCase();
    if (seen.has(key)) continue;
    if (room.length > 80) throw new HubError("Keep each room name under 80 characters.");
    seen.add(key);
    rooms.push(room);
  }
  if (rooms.length > 12) throw new HubError("Pick 12 rooms or fewer. Put the rest in the notes.");
  return rooms;
}

/** Checks a calendar request and writes it up the way the calendar owner reads it. */
export function calendarRequestDraft(input: CalendarRequestInput, today: Date): CalendarRequestDraft {
  const type = CALENDAR_REQUEST_TYPES.find((item) => item === input.type.trim());
  if (!type) throw new HubError("Choose what kind of calendar request this is.");
  const title = clip(input.title, 200, "the name");
  if (!title) {
    throw new HubError(type === "Change or cancel" ? "Which event is changing?" : type === "Room reservation" ? "What is the room for?" : "What is the event called?");
  }

  if (!input.date.trim()) throw new HubError("Pick the date.");
  const neededBy = toSheetDate(input.date);
  const day = parseSheetDate(neededBy);
  if (!day) throw new HubError("Pick the date.");
  if (day.getTime() < today.getTime()) throw new HubError("That date has already passed.");
  if (day.getTime() > addUtcDays(today, 730).getTime()) throw new HubError("Pick a date within the next two years.");

  let when = `${formatFriendly(neededBy)}, all day`;
  if (!input.allDay) {
    const start = minutes(input.start);
    const end = minutes(input.end);
    if (start === null || end === null) throw new HubError("Add a start and end time, or check All day.");
    if (end <= start) throw new HubError("The end time needs to be after the start time.");
    when = `${formatFriendly(neededBy)}, ${clockLabel(input.start)} to ${clockLabel(input.end)}`;
  }

  const rooms = roomList(input.rooms, input.otherRoom);
  if (type === "Room reservation" && rooms.length === 0) throw new HubError("Pick the room you need.");
  const repeats = oneOf(input.repeats, CALENDAR_REPEATS, "Just once");
  const publicCalendar = oneOf(input.publicCalendar, PUBLIC_CALENDAR_CHOICES, "Not sure");
  const setup = clip(input.setup, 500, "the setup");
  const notes = clip(input.notes, 1000, "the notes");
  if (type === "Change or cancel" && !notes) throw new HubError("Say what is changing in the notes.");

  const lines = [
    `Type: ${type}`,
    `When: ${when}`,
    repeats === "Just once" ? "" : `Repeats: ${repeats}`,
    `Rooms: ${rooms.length > 0 ? rooms.join(", ") : "None picked"}`,
    isNewEvent(type) ? `Public calendar: ${publicCalendar}` : "",
    setup ? `Setup: ${setup}` : "",
    notes ? `Notes: ${notes}` : "",
  ];
  return { title, neededBy, details: lines.filter(Boolean).join("\n") };
}

/** The first lines of a calendar request, for an alert: "Room reservation, Sun, Dec 13, 5:00 PM to 7:00 PM. Fellowship Hall". */
export function calendarSummary(details: string): string {
  const fields = new Map<string, string>();
  for (const line of details.split("\n")) {
    const at = line.indexOf(":");
    if (at > 0) fields.set(line.slice(0, at).trim(), line.slice(at + 1).trim());
  }
  const type = fields.get("Type") ?? "";
  const when = fields.get("When") ?? "";
  const rooms = fields.get("Rooms") ?? "";
  const head = [type, when].filter(Boolean).join(", ");
  const tail = rooms && rooms !== "None picked" ? `. ${rooms}` : "";
  return `${head}${tail}`.trim();
}
