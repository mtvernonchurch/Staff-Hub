import type { GraphicsRequest, StaffMember, TimeAway, WorkStatus } from "@/lib/data/types";
import { isAdmin } from "@/lib/domain/access";
import { addUtcDays, parseSheetDate, sameDay } from "@/lib/domain/dates";
import { namesMatch } from "@/lib/domain/people";
import type { RoutedNeed } from "@/lib/domain/permissions";

/** The Hub Settings row that names who new graphics requests are assigned to. */
export const GRAPHICS_OWNER_SETTING = "Graphics Owner";

/** The Hub Settings row that names who office supply orders go to (the office assistant). */
export const SUPPLIES_OWNER_SETTING = "Office Supplies Owner";

/** The Hub Settings row that names who calendar requests go to (whoever keeps the Planning Center calendar). */
export const CALENDAR_OWNER_SETTING = "Calendar Owner";

/** The Hub Settings row that names who maintenance requests go to first. They can pass each one on. */
export const MAINTENANCE_OWNER_SETTING = "Maintenance Owner";

/** The Hub Settings row that names who social media requests go to (whoever posts for the church). */
export const SOCIAL_OWNER_SETTING = "Social Media Owner";

/** The Hub Settings row that names who approves time away. Blank means any admin. */
export const AWAY_APPROVER_SETTING = "Time Away Approver";

/** The Hub Settings row for each kind of request that goes straight to one person. */
export const ROUTED_OWNER_SETTING: Record<RoutedNeed, string> = {
  "Office supplies": SUPPLIES_OWNER_SETTING,
  Calendar: CALENDAR_OWNER_SETTING,
  Maintenance: MAINTENANCE_OWNER_SETTING,
  "Social media": SOCIAL_OWNER_SETTING,
};

/** What the graphics form offers. Social posts have their own request now. "Social post" stays valid for older rows. */
export const GRAPHICS_NEEDS = ["Graphic", "Video/reel", "Slide", "Print", "Social post"] as const;
export const GRAPHICS_FORM_NEEDS = ["Graphic", "Video/reel", "Slide", "Print"] as const;
export const GRAPHICS_PLATFORMS = ["Facebook", "Instagram", "TikTok", "YouTube", "Website", "Slides", "Print"] as const;
export const GRAPHICS_STATUSES = ["Received", "In progress", "Ready for review", "Changes requested", "Approved", "Done"] as const;

export const AWAY_KINDS = ["PTO/vacation", "Sick", "Personal", "Conference/training", "Other"] as const;
/** "Needs changes" means the approver sent it back with a note; the person who asked updates it and sends it again. */
export const AWAY_STATUSES = ["Pending", "Needs changes", "Approved", "Denied"] as const;

/** Hub Settings key for the Google Calendar that approved time away goes on (the Staff Time Off calendar). */
export const TIME_OFF_CALENDAR_SETTING = "Time Off Calendar";

export const WORK_PLACES = ["In office", "Working from home", "Out", "Off-site/visiting"] as const;

/** Labels on the home pills. Stored values stay the same so older sheet rows still match. */
export const WORK_PILLS: { value: (typeof WORK_PLACES)[number]; label: string }[] = [
  { value: "In office", label: "In office" },
  { value: "Working from home", label: "Working from home" },
  { value: "Off-site/visiting", label: "Visiting" },
  { value: "Out", label: "Out today" },
];

export function workPlaceLabel(value: string): string {
  return WORK_PILLS.find((pill) => pill.value === value)?.label ?? value;
}

export function isShortNotice(neededBy: string, today: Date): boolean {
  const due = parseSheetDate(neededBy);
  if (!due) return false;
  return due.getTime() < addUtcDays(today, 7).getTime();
}

export function splitList(value: string): string[] {
  return value
    .split(/[\n,]/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function graphicsOpen(rows: GraphicsRequest[]): GraphicsRequest[] {
  return rows.filter((row) => row.status !== "Done");
}

export function graphicsForPerson(rows: GraphicsRequest[], name: string): GraphicsRequest[] {
  return graphicsOpen(rows).filter((row) => namesMatch(row.requestedBy, name) || namesMatch(row.assignedTo, name));
}

export function awayCovers(row: Pick<TimeAway, "start" | "end">, today: Date): boolean {
  const start = parseSheetDate(row.start);
  const end = parseSheetDate(row.end) ?? start;
  if (!start || !end) return false;
  return start.getTime() <= today.getTime() && end.getTime() >= today.getTime();
}

export function whosOut(rows: TimeAway[], today: Date): TimeAway[] {
  return rows.filter((row) => row.status === "Approved" && awayCovers(row, today));
}

export function timeAwayForPerson(rows: TimeAway[], name: string, today: Date): TimeAway[] {
  return rows.filter((row) => {
    if (!namesMatch(row.requestedBy, name) || row.status === "Denied") return false;
    if (row.status === "Pending") return true;
    const end = parseSheetDate(row.end) ?? parseSheetDate(row.start);
    return Boolean(end && end.getTime() >= today.getTime());
  });
}

export function pendingTimeAway(rows: TimeAway[]): TimeAway[] {
  return rows.filter((row) => row.status === "Pending");
}

/**
 * Who approves a time away request: the Time Away Approver in Hub Settings.
 * Nobody approves their own. When the approver asks for time off, or no
 * approver is set, any other admin decides.
 */
export function decidesAway(person: StaffMember, row: Pick<TimeAway, "requestedBy">, approver: string): boolean {
  if (namesMatch(person.name, row.requestedBy)) return false;
  if (approver && !namesMatch(approver, row.requestedBy)) return namesMatch(person.name, approver);
  return isAdmin(person);
}

/** Who a time away request is waiting on, in words. */
export function awayWaitingOn(row: Pick<TimeAway, "requestedBy">, approver: string): string {
  return approver && !namesMatch(approver, row.requestedBy) ? approver : "an admin";
}

/** Approved time away that touches any day from start through end. */
export function awayBetween(rows: TimeAway[], start: Date, end: Date): TimeAway[] {
  return rows.filter((row) => {
    if (row.status !== "Approved") return false;
    const first = parseSheetDate(row.start);
    const last = parseSheetDate(row.end) ?? first;
    if (!first || !last) return false;
    return first.getTime() <= end.getTime() && last.getTime() >= start.getTime();
  });
}

export function workForDay(rows: WorkStatus[], todayLabel: string): WorkStatus[] {
  return rows.filter((row) => sameDay(row.date, todayLabel));
}
