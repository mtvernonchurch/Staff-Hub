export type PcoRef = { type?: string; id?: string };

export type PcoResource = {
  type?: string;
  id?: string;
  attributes?: Record<string, unknown>;
  relationships?: Record<string, { data?: PcoRef | PcoRef[] | null }>;
};

export type PcoDocument = {
  data?: PcoResource[];
  included?: PcoResource[];
  links?: { next?: string | null };
};

/** Where a calendar row came from. Groups stay off the home week. */
export type CalendarSource = "event" | "room" | "group";

export type UpcomingEvent = {
  id: string;
  name: string;
  startsAt: string;
  endsAt: string;
  location: string;
  allDay: boolean;
  day: string;
  source: CalendarSource;
};

/** One service (a check-in time of Sunday Services | All Campus) in Planning Center Check-Ins. */
export type ServiceAttendance = {
  eventTimeId: string;
  startsAt: string;
  /** The service time in Columbus, like "9:00 AM". */
  label: string;
  /** The Worship headcount for this service, or null until someone enters it in Planning Center. */
  worship: number | null;
  /** People checked in as regulars or guests (the kids rooms), not volunteers. */
  kids: number;
  /** People checked in as volunteers. */
  volunteers: number;
};

/** Worship, kids and volunteers for one Sunday, service by service. */
export type SundayAttendance = {
  sunday: string;
  services: ServiceAttendance[];
  /** The Worship headcounts entered so far, added up; null when none are entered. */
  worship: number | null;
  /** How many services have no Worship headcount yet. */
  worshipMissing: number;
  kids: number;
  volunteers: number;
};

export type RecentAttendance = {
  /** The Check-Ins event the numbers come from, like "Sunday Services | All Campus". */
  eventName: string;
  coming: SundayAttendance;
  last: SundayAttendance;
  sundays: SundayAttendance[];
};
