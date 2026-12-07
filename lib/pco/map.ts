import type { CalendarSource, PcoDocument, PcoRef, PcoResource, RecentAttendance, ServiceAttendance, SundayAttendance, UpcomingEvent } from "@/lib/pco/types";
import { addUtcDays, chicagoToday, formatUsDate } from "@/lib/domain/dates";

export function chicagoTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function attr(resource: PcoResource | undefined, name: string): string {
  const value = resource?.attributes?.[name];
  return value == null ? "" : String(value);
}

function refsOf(data: PcoRef | PcoRef[] | null | undefined): PcoRef[] {
  if (!data) return [];
  return Array.isArray(data) ? data : [data];
}

function related(resource: PcoResource | undefined, name: string): { type: string; id: string } | null {
  const ref = refsOf(resource?.relationships?.[name]?.data).find((item) => item?.id);
  if (!ref?.id) return null;
  return { type: ref.type ?? "", id: String(ref.id) };
}


function indexIncluded(docs: PcoDocument[]): Map<string, PcoResource> {
  const index = new Map<string, PcoResource>();
  for (const doc of docs) {
    for (const row of doc.included ?? []) {
      if (row.type && row.id) index.set(`${row.type}:${row.id}`, row);
    }
    for (const row of doc.data ?? []) {
      if (row.type && row.id) index.set(`${row.type}:${row.id}`, row);
    }
  }
  return index;
}

function approved(status: string): boolean {
  const value = status.trim().toLowerCase();
  return value === "" || value === "a" || value === "approved";
}

export function groupsFeedIds(docs: PcoDocument[]): Set<string> {
  const ids = new Set<string>();
  for (const doc of docs) {
    for (const row of doc.data ?? []) {
      if (row.type && row.type !== "Feed") continue;
      if (attr(row, "feed_type").toLowerCase() === "groups" && row.id) ids.add(String(row.id));
    }
  }
  return ids;
}

/** Event ids that belong to a Groups feed. Those instances are Groups events, not church events. */
export function eventIdsOnFeeds(docs: PcoDocument[], feedIds: ReadonlySet<string>): Set<string> {
  const ids = new Set<string>();
  if (feedIds.size === 0) return ids;
  for (const doc of docs) {
    for (const row of doc.data ?? []) {
      if (!row.id || (row.type && row.type !== "Event")) continue;
      const feed = related(row, "feed");
      if (!feed || feedIds.has(feed.id)) ids.add(String(row.id));
    }
  }
  return ids;
}

function inWindow(day: Date, start: Date, end: Date): boolean {
  return day.getTime() >= start.getTime() && day.getTime() < end.getTime();
}

function sorted(events: UpcomingEvent[]): UpcomingEvent[] {
  return events.sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.name.localeCompare(b.name));
}

function flagged(value: unknown, text: string): boolean {
  return value === true || text.toLowerCase() === "true";
}

/**
 * Approved Calendar instances inside the window.
 * Instances whose event sits on a Groups feed are left out. Groups has its own list.
 */
export function mapEventInstances(
  docs: PcoDocument[],
  start: Date,
  end: Date,
  exclude: { eventIds?: ReadonlySet<string>; feedIds?: ReadonlySet<string> } = {},
): UpcomingEvent[] {
  const included = indexIncluded(docs);
  const events: UpcomingEvent[] = [];
  for (const doc of docs) {
    for (const row of doc.data ?? []) {
      if (row.type && row.type !== "EventInstance") continue;
      if (flagged(row.attributes?.canceled, attr(row, "canceled"))) continue;
      const startsAt = attr(row, "starts_at");
      const when = new Date(startsAt);
      if (!startsAt || Number.isNaN(when.getTime())) continue;
      const day = chicagoToday(when);
      if (!inWindow(day, start, end)) continue;
      const parentRef = related(row, "event");
      const parent = parentRef ? included.get(`${parentRef.type}:${parentRef.id}`) ?? included.get(`Event:${parentRef.id}`) : undefined;
      if (parentRef && exclude.eventIds?.has(parentRef.id)) continue;
      const parentFeed = related(parent, "feed");
      if (parentFeed && exclude.feedIds?.has(parentFeed.id)) continue;
      const status = attr(parent, "approval_status") || attr(row, "approval_status");
      if (!approved(status)) continue;
      const kind = (attr(parent, "kind") || attr(row, "kind")).toLowerCase();
      if (kind === "blockout") continue;
      const name = attr(row, "name") || attr(parent, "name") || "Untitled event";
      events.push({
        id: String(row.id ?? `${name}-${startsAt}`),
        name,
        startsAt,
        endsAt: attr(row, "ends_at"),
        location: attr(row, "location"),
        allDay: flagged(row.attributes?.all_day_event, attr(row, "all_day_event")),
        day: formatUsDate(day),
        source: "event",
        rooms: [],
      });
    }
  }
  return sorted(events);
}

/** Room names from Planning Center Calendar resources, A to Z. Equipment is left out. */
export function mapRoomNames(docs: PcoDocument[]): string[] {
  const names = new Set<string>();
  for (const doc of docs) {
    for (const row of doc.data ?? []) {
      if (row.type && row.type !== "Resource") continue;
      if (attr(row, "kind").toLowerCase() !== "room") continue;
      const name = attr(row, "name").replace(/\s+/g, " ").trim();
      if (name) names.add(name);
    }
  }
  return [...names].sort((a, b) => a.localeCompare(b));
}

/**
 * Room names booked for each event instance, keyed by the instance id.
 * Equipment (`kind` Resource) is left out. A room booked with no event is not listed anywhere.
 */
export function mapBookedRooms(docs: PcoDocument[]): Map<string, string[]> {
  const included = indexIncluded(docs);
  const rooms = new Map<string, string[]>();
  for (const doc of docs) {
    for (const row of doc.data ?? []) {
      if (row.type && row.type !== "ResourceBooking") continue;
      const instanceRef = related(row, "event_instance");
      if (!instanceRef) continue;
      const resourceRef = related(row, "resource");
      const resource = resourceRef ? included.get(`${resourceRef.type || "Resource"}:${resourceRef.id}`) ?? included.get(`Resource:${resourceRef.id}`) : undefined;
      if (attr(resource, "kind").toLowerCase() !== "room") continue;
      const name = attr(resource, "name").replace(/\s+/g, " ").trim();
      if (!name) continue;
      const list = rooms.get(instanceRef.id) ?? [];
      if (!list.some((room) => room.toLowerCase() === name.toLowerCase())) list.push(name);
      rooms.set(instanceRef.id, list);
    }
  }
  return rooms;
}

/** Puts each event's booked rooms on it. Rooms come back A to Z. */
export function withRooms(events: UpcomingEvent[], rooms: Map<string, string[]>): UpcomingEvent[] {
  return events.map((event) => {
    const booked = rooms.get(event.id);
    return booked && booked.length > 0 ? { ...event, rooms: [...booked].sort((a, b) => a.localeCompare(b)) } : event;
  });
}

/** Groups events. Canceled meetings are dropped. The group name is the place label. */
export function mapGroupEvents(docs: PcoDocument[], start: Date, end: Date): UpcomingEvent[] {
  const included = indexIncluded(docs);
  const events: UpcomingEvent[] = [];
  for (const doc of docs) {
    for (const row of doc.data ?? []) {
      if (row.type && row.type !== "Event") continue;
      if (flagged(row.attributes?.canceled, attr(row, "canceled"))) continue;
      const startsAt = attr(row, "starts_at");
      const when = new Date(startsAt);
      if (!startsAt || Number.isNaN(when.getTime())) continue;
      const day = chicagoToday(when);
      if (!inWindow(day, start, end)) continue;
      const groupRef = related(row, "group");
      const group = groupRef ? included.get(`${groupRef.type || "Group"}:${groupRef.id}`) ?? included.get(`Group:${groupRef.id}`) : undefined;
      const groupName = attr(group, "name");
      const name = attr(row, "name") || groupName || "Group event";
      events.push({
        id: `group-${row.id ?? name}-${startsAt}`,
        name,
        startsAt,
        endsAt: attr(row, "ends_at"),
        location: groupName,
        allDay: flagged(row.attributes?.multi_day, attr(row, "multi_day")),
        day: formatUsDate(day),
        source: "group" satisfies CalendarSource,
        rooms: [],
      });
    }
  }
  return sorted(events);
}

export function eventsWithinDays(events: UpcomingEvent[], today: Date, days: number): UpcomingEvent[] {
  const start = today.getTime();
  const end = addUtcDays(today, days).getTime();
  return events.filter((event) => {
    const [month, day, year] = event.day.split("/").map(Number);
    const time = Date.UTC(year, month - 1, day);
    return time >= start && time < end;
  });
}

export function groupEventsByDay(events: UpcomingEvent[]): { day: string; events: UpcomingEvent[] }[] {
  const groups: { day: string; events: UpcomingEvent[] }[] = [];
  for (const event of events) {
    const last = groups.at(-1);
    if (last?.day === event.day) last.events.push(event);
    else groups.push({ day: event.day, events: [event] });
  }
  return groups;
}

export function comingSunday(today: Date): Date {
  const delta = today.getUTCDay() === 0 ? 0 : 7 - today.getUTCDay();
  return addUtcDays(today, delta);
}

export function isSundayServicesName(name: string): boolean {
  return /sunday services?/i.test(name);
}

function numberAttr(resource: PcoResource | undefined, name: string): number | null {
  const value = resource?.attributes?.[name];
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function sundayKey(instant: Date): string | null {
  const day = chicagoToday(instant);
  if (day.getUTCDay() !== 0) return null;
  return formatUsDate(day);
}

function lookup(index: Map<string, PcoResource>, ref: { type: string; id: string } | null): PcoResource | undefined {
  if (!ref) return undefined;
  return index.get(`${ref.type || "EventTime"}:${ref.id}`) ?? index.get(`EventTime:${ref.id}`) ?? index.get(`AttendanceType:${ref.id}`);
}

function sundayFrom(sunday: string, services: ServiceAttendance[]): SundayAttendance {
  const entered = services.filter((service) => service.worship !== null);
  return {
    sunday,
    services,
    worship: entered.length > 0 ? entered.reduce((sum, service) => sum + (service.worship ?? 0), 0) : null,
    worshipMissing: services.length - entered.length,
    kids: services.reduce((sum, service) => sum + service.kids, 0),
    volunteers: services.reduce((sum, service) => sum + service.volunteers, 0),
  };
}

/**
 * Sunday attendance, tied to the Sunday Services check-in event and nothing else.
 * - Worship is the Worship headcount someone enters for each service. A service
 *   without one stays "not entered yet"; check-ins never stand in for it.
 * - Kids and volunteers are Planning Center's own check-in counts for each
 *   service time: regulars plus guests, and volunteers.
 */
export function mapSundayAttendance(
  headcounts: PcoDocument[],
  events: PcoDocument[],
  eventTimes: PcoDocument[],
  today: Date,
  weeks = 6,
): RecentAttendance {
  const index = indexIncluded([...headcounts, ...events, ...eventTimes]);
  const sundayEvents = new Map<string, string>();
  for (const row of index.values()) {
    if (row.type === "Event" && row.id && isSundayServicesName(attr(row, "name"))) sundayEvents.set(String(row.id), attr(row, "name"));
  }

  const worshipByTime = new Map<string, number>();
  for (const doc of headcounts) {
    for (const row of doc.data ?? []) {
      if (row.type && row.type !== "Headcount") continue;
      const typeName = attr(lookup(index, related(row, "attendance_type")), "name");
      if (!/^worship$/i.test(typeName.trim())) continue;
      const timeRef = related(row, "event_time");
      if (!timeRef) continue;
      worshipByTime.set(timeRef.id, (worshipByTime.get(timeRef.id) ?? 0) + (numberAttr(row, "total") ?? 0));
    }
  }

  const coming = comingSunday(today);
  const sundayList = Array.from({ length: weeks }, (_, offset) => formatUsDate(addUtcDays(coming, -7 * (weeks - 1 - offset))));
  const services = new Map<string, ServiceAttendance[]>(sundayList.map((sunday) => [sunday, []]));
  const seen = new Set<string>();
  for (const time of index.values()) {
    if (time.type !== "EventTime" || !time.id || seen.has(String(time.id))) continue;
    seen.add(String(time.id));
    const eventRef = related(time, "event");
    if (!eventRef || !sundayEvents.has(eventRef.id)) continue;
    const startsAt = attr(time, "starts_at");
    const when = new Date(startsAt);
    if (!startsAt || Number.isNaN(when.getTime())) continue;
    const sunday = sundayKey(when);
    const list = sunday ? services.get(sunday) : undefined;
    if (!list) continue;
    const id = String(time.id);
    list.push({
      eventTimeId: id,
      startsAt,
      label: chicagoTime(startsAt),
      worship: worshipByTime.has(id) ? worshipByTime.get(id)! : null,
      kids: (numberAttr(time, "regular_count") ?? 0) + (numberAttr(time, "guest_count") ?? 0),
      volunteers: numberAttr(time, "volunteer_count") ?? 0,
    });
  }

  const sundays = sundayList.map((sunday) =>
    sundayFrom(sunday, [...(services.get(sunday) ?? [])].sort((a, b) => a.startsAt.localeCompare(b.startsAt))),
  );
  return {
    eventName: [...sundayEvents.values()][0] ?? "Sunday Services",
    coming: sundays.at(-1)!,
    last: sundays.at(-2) ?? sundays.at(-1)!,
    sundays,
  };
}

export function noonChicago(day: Date): string {
  let instant = new Date(day.getTime() + 17 * 60 * 60 * 1000);
  const hour = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant).find((part) => part.type === "hour");
  const current = Number(hour?.value ?? "12");
  instant = new Date(instant.getTime() + (12 - current) * 60 * 60 * 1000);
  return instant.toISOString();
}
