import type { RecentAttendance, SundayAttendance, UpcomingEvent } from "@/lib/pco/types";
import { addUtcDays, formatUsDate } from "@/lib/domain/dates";
import { comingSunday, noonChicago } from "@/lib/pco/map";

export function sampleUpcomingEvents(today: Date): UpcomingEvent[] {
  const church = "Mt Vernon Church - 200 Mount Vernon Road, Columbus, MS 39702";
  const rows: Array<{ offset: number; name: string; location: string; source: UpcomingEvent["source"]; rooms?: string[]; allDay?: boolean }> = [
    { offset: 0, name: "Sample staff lunch", location: "", source: "event", rooms: ["Office"] },
    { offset: 1, name: "Sample staff meeting", location: church, source: "event", rooms: ["Fellowship Hall"] },
    { offset: 1, name: "Sample football banquet", location: "", source: "event", allDay: true },
    { offset: 2, name: "Sample men's breakfast", location: "Men's group", source: "group" },
    { offset: 6, name: "Sample Sunday worship", location: church, source: "event", rooms: ["Kids hallway", "Worship room"] },
    { offset: 10, name: "Sample kids rehearsal", location: "", source: "event", rooms: ["Kids hallway"] },
    { offset: 20, name: "Sample choir night", location: "Choir room - 200 Mt Vernon Rd, Columbus, MS 39702", source: "event" },
  ];
  return rows.map((row, index) => {
    const day = addUtcDays(today, row.offset);
    return {
      id: `sample_${row.source}_${row.offset}_${index}`,
      name: row.name,
      startsAt: noonChicago(day),
      endsAt: "",
      location: row.location,
      allDay: Boolean(row.allDay),
      day: formatUsDate(day),
      source: row.source,
      rooms: row.rooms ?? [],
    };
  });
}

/** Rooms for the preview, matching the sample events. */
export function sampleRooms(): string[] {
  return ["Choir room", "Fellowship Hall", "Kids hallway", "Office", "Worship room"];
}

export function sampleAttendance(today: Date): RecentAttendance {
  const coming = comingSunday(today);
  // [9:00 worship, 11:00 worship, 9:00 kids, 11:00 kids, 9:00 volunteers, 11:00 volunteers]; null = headcount not entered yet
  const weeks: [number | null, number | null, number, number, number, number][] = [
    [190, 96, 52, 18, 33, 16],
    [198, 104, 55, 21, 35, 18],
    [186, 92, 50, 19, 30, 17],
    [204, 88, 57, 20, 34, 18],
    [null, null, 54, 13, 41, 28],
    [null, null, 0, 0, 0, 0],
  ];
  const sundays: SundayAttendance[] = weeks.map(([w9, w11, k9, k11, v9, v11], index) => {
    const day = addUtcDays(coming, -7 * (weeks.length - 1 - index));
    const services = [
      { eventTimeId: `sample-${index}-9`, startsAt: `${day.toISOString().slice(0, 10)}T15:00:00Z`, label: "9:00 AM", worship: w9, kids: k9, volunteers: v9 },
      { eventTimeId: `sample-${index}-11`, startsAt: `${day.toISOString().slice(0, 10)}T17:00:00Z`, label: "11:00 AM", worship: w11, kids: k11, volunteers: v11 },
    ];
    const entered = services.filter((service) => service.worship !== null);
    return {
      sunday: formatUsDate(day),
      services,
      worship: entered.length ? entered.reduce((sum, service) => sum + (service.worship ?? 0), 0) : null,
      worshipMissing: services.length - entered.length,
      kids: k9 + k11,
      volunteers: v9 + v11,
    };
  });
  return { eventName: "Sunday Services | All Campus", coming: sundays[5]!, last: sundays[4]!, sundays };
}
