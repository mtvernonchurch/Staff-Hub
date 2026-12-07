import type { CalendarEvent, TimeAway } from "@/lib/data/types";
import { addUtcDays, formatUsDate, parseSheetDate } from "@/lib/domain/dates";
import { chicagoTime } from "@/lib/pco/map";
import type { UpcomingEvent } from "@/lib/pco/types";

export type DayItemSource = "Event" | "Group" | "Calendar" | "Away";

export type DayItem = {
  id: string;
  name: string;
  day: string;
  time: string;
  location: string;
  source: DayItemSource;
};

const FROM_PCO = { event: "Event", group: "Group" } as const;

/**
 * Where an event is, in a few words: its booked rooms, or else the place
 * before the street address ("Basement - 200 Mt Vernon Rd" → "Basement").
 */
export function eventPlace(event: Pick<UpcomingEvent, "location" | "rooms">): string {
  if (event.rooms.length > 0) return event.rooms.join(", ");
  const location = event.location.replace(/\s+/g, " ").trim();
  const dash = location.indexOf(" - ");
  return dash > 0 ? location.slice(0, dash).trim() : location;
}

export function pcoDayItems(events: UpcomingEvent[]): DayItem[] {
  return events.map((event) => ({
    id: `pco-${event.source}-${event.id}`,
    name: event.name,
    day: event.day,
    time: event.allDay ? "All day" : chicagoTime(event.startsAt),
    location: eventPlace(event),
    source: FROM_PCO[event.source],
  }));
}

function sameName(a: string, b: string): boolean {
  const clean = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return clean(a) === clean(b);
}

/**
 * The church calendar items (the Calendar tab) that are not already a
 * Planning Center event on the same day with the same name, so nothing shows twice.
 */
export function withoutRepeats(sheetItems: DayItem[], pcoItems: DayItem[]): DayItem[] {
  return sheetItems.filter((item) => !pcoItems.some((pco) => pco.day === item.day && sameName(pco.name, item.name)));
}

export function sheetDayItems(events: CalendarEvent[]): DayItem[] {
  return events.map((event) => ({
    id: `sheet-${event.id}`,
    name: event.event,
    day: event.date,
    time: event.time || "Time not set",
    location: event.location,
    source: "Calendar",
  }));
}

/**
 * Approved time away, one row per day it covers, from start through end.
 * It says who is out, not why: the kind (sick, personal) stays on the request.
 */
export function awayDayItems(rows: TimeAway[], start: Date, end: Date): DayItem[] {
  const items: DayItem[] = [];
  for (const row of rows) {
    if (row.status !== "Approved") continue;
    const first = parseSheetDate(row.start);
    const last = parseSheetDate(row.end) ?? first;
    if (!first || !last) continue;
    for (let day = first; day.getTime() <= last.getTime(); day = addUtcDays(day, 1)) {
      if (day.getTime() < start.getTime() || day.getTime() > end.getTime()) continue;
      items.push({
        id: `away-${row.id}-${formatUsDate(day)}`,
        name: `${row.requestedBy} is out`,
        day: formatUsDate(day),
        time: row.halfDay ? "Half day" : "All day",
        location: row.coverage ? `${row.coverage} is covering` : "",
        source: "Away",
      });
    }
  }
  return items;
}

function minutes(time: string): number {
  if (/all day|half day/i.test(time)) return -1;
  const match = /(\d{1,2}):(\d{2})\s*(AM|PM)/i.exec(time);
  if (!match) return 24 * 60;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const ampm = match[3]?.toUpperCase();
  if (ampm === "PM" && hour !== 12) hour += 12;
  if (ampm === "AM" && hour === 12) hour = 0;
  return hour * 60 + minute;
}

/** One day's items: events by time, then who is out, so a full day still shows its events first. */
export function itemsOnDay(items: DayItem[], day: string): DayItem[] {
  const away = (item: DayItem) => (item.source === "Away" ? 1 : 0);
  return items
    .filter((item) => item.day === day)
    .sort((a, b) => away(a) - away(b) || minutes(a.time) - minutes(b.time) || a.name.localeCompare(b.name) || a.source.localeCompare(b.source));
}
