import type { EventPlan, StaffMember } from "@/lib/data/types";
import { isAdmin } from "@/lib/domain/access";
import { clockLabel } from "@/lib/domain/calendar-request";
import { addUtcDays, formatFriendly, parseSheetDate, toInputDate, toSheetDate } from "@/lib/domain/dates";
import { namesMatch } from "@/lib/domain/people";
import { HubError } from "@/lib/hub-error";

/**
 * Event plans: one lead, a scope, and the needs the Event Board tracks
 * from approval through wrap-up. A room change on its own stays a calendar request.
 */
export const EVENT_SCOPES = [
  { value: "Ministry event", leadDays: 28, weeks: 4, short: "a ministry event" },
  { value: "Church-wide or large event", leadDays: 56, weeks: 8, short: "a church-wide or large event" },
  { value: "Off-campus / trip with minors", leadDays: 56, weeks: 8, short: "an off-campus trip" },
] as const;

export type EventScope = (typeof EVENT_SCOPES)[number]["value"];

export const OFF_CAMPUS_SCOPE: EventScope = "Off-campus / trip with minors";

export const EVENT_STAGES = [
  "Submitted / Needs Approval",
  "Approved / Booking",
  "On Calendar / Preparing",
  "Wrap-Up / Done",
  "Canceled",
] as const;

export type EventStage = (typeof EVENT_STAGES)[number];

export const EVENT_STAGE_NOTES: Record<EventStage, string> = {
  "Submitted / Needs Approval": "The Executive Pastor reviews the plan.",
  "Approved / Booking": "The Administrative Director adds it to Planning Center Calendar, Registrations, and Church Center.",
  "On Calendar / Preparing": "It is on the calendar. The Event Lead keeps preparing the team, the room, and promotion.",
  "Wrap-Up / Done": "Thank the team within 48 hours, turn card receipts in within 7 days, and save the recap in Drive.",
  Canceled: "Kept so the history stays. The Administrative Director tells everyone who signed up.",
};

export const PRIVACY_NOTE =
  "Keep minors' personal details out of this form. Yes or no, and age groups, are enough. Do not add a child's name, a family sign-up list, or anything that identifies a minor.";

export const TRIP_REMINDER =
  "Off-campus trips with minors follow Safety Guide 03. Get the trip approved and on the church calendar before you promote it or pay a deposit.";

export const SECURITY_HINT =
  "Ask Security and Medical 6 weeks ahead for Easter or Christmas, 30 days ahead for 100 or more people or a public event, and 14 days ahead for any other event.";

export const REGISTRANT_NOTE =
  "If plans change or this event is canceled, the Administrative Director tells everyone who signed up.";

export const EVENT_NEEDS = [
  { key: "room", label: "Room" },
  { key: "production", label: "Production" },
  { key: "childcare", label: "Childcare" },
  { key: "security", label: "Security/Medical" },
  { key: "food", label: "Food/Hospitality" },
  { key: "volunteers", label: "Volunteers" },
  { key: "registration", label: "Registration" },
  { key: "budget", label: "Budget" },
] as const;

export type EventNeedKey = (typeof EVENT_NEEDS)[number]["key"];

export const WRAP_UP_ITEMS = [
  { key: "thankTeam", label: "Thank the team within 48 hours" },
  { key: "receiptsIn", label: "Card receipts in within 7 days" },
  { key: "recapSaved", label: "Recap saved in Drive" },
] as const;

export type EventPlanInput = {
  name: string;
  lead: string;
  scope: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  attendance: string;
  minors: string;
  purpose: string;
  seniorPastor: boolean;
  pastoralLeadership: boolean;
  room: boolean;
  roomNotes: string;
  production: boolean;
  productionNotes: string;
  childcare: boolean;
  childcareAges: string;
  security: boolean;
  securityNotes: string;
  food: boolean;
  foodNotes: string;
  budget: boolean;
  estimatedCost: string;
  budgetNotes: string;
  volunteers: boolean;
  volunteerNotes: string;
  registration: boolean;
  registrationFee: string;
  registrationCap: string;
  registrationNotes: string;
};

export type EventPlanDraft = Omit<
  EventPlan,
  "id" | "requestedBy" | "status" | "thankTeam" | "receiptsIn" | "recapSaved" | "created" | "updated"
>;

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

function clip(value: string, max: number, label: string): string {
  const trimmed = value.replace(/\s+$/g, "").trim();
  if (trimmed.length > max) throw new HubError(`Keep ${label} under ${max.toLocaleString("en-US")} characters.`);
  return trimmed;
}

function minutes(value: string): number | null {
  const match = TIME.exec(value.trim());
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** "6:00 PM" or "18:00" → "18:00" for a time input. Anything else is blank. */
export function toTimeInput(value: string): string {
  const trimmed = value.trim();
  if (TIME.test(trimmed)) return trimmed;
  const match = /^(\d{1,2}):([0-5]\d)\s*(AM|PM)$/i.exec(trimmed);
  if (!match) return "";
  let hour = Number(match[1]);
  if (hour < 1 || hour > 12) return "";
  const pm = match[3].toUpperCase() === "PM";
  if (hour === 12) hour = pm ? 12 : 0;
  else if (pm) hour += 12;
  return `${String(hour).padStart(2, "0")}:${match[2]}`;
}

export function isEventStage(value: string): value is EventStage {
  return (EVENT_STAGES as readonly string[]).includes(value);
}

export function scopeOf(value: string) {
  return EVENT_SCOPES.find((scope) => scope.value === value.trim()) ?? null;
}

/**
 * A non-blocking note when the start date is inside the scope's lead time.
 * A date on the lead-time day itself is on time. A past date says nothing here.
 */
export function leadTimeNotice(scope: string, start: string, today: Date | string): string | null {
  const spec = scopeOf(scope);
  const day = parseSheetDate(start);
  const todayDate = today instanceof Date ? today : parseSheetDate(today);
  if (!spec || !day || !todayDate) return null;
  const days = Math.round((day.getTime() - todayDate.getTime()) / 86_400_000);
  if (days < 0 || days >= spec.leadDays) return null;
  return `This date is inside the ${spec.weeks}-week lead time for ${spec.short}. Last-minute items go to Monday staff meeting.`;
}

export const QUARTERLY_PLAN_NOTE =
  "Ministries submit Event Plans for a quarter by the first day of the quarter before it: January 1 for April–June, April 1 for July–September, July 1 for October–December, and October 1 for January–March of the following year. An Easter Bash in April is due by January 1.";

export const QUARTERLY_DEADLINE_NOTICE =
  "This event is past the quarterly deadline. Raise it at the Monday staff meeting.";

/** Shown with the lead-time notice, which already points to Monday staff meeting. */
export const QUARTERLY_DEADLINE_ALSO_NOTICE = "This event is also past the quarterly deadline.";

/**
 * The day an Event Plan for this date is due: the first day of the quarter
 * before the one the event falls in. January–March is due October 1 of the
 * year before. A blank or impossible date has no deadline.
 */
export function quarterSubmissionDeadline(start: string): Date | null {
  const day = parseSheetDate(start);
  if (!day) return null;
  const month = day.getUTCMonth();
  const year = day.getUTCFullYear();
  if (month < 3) return new Date(Date.UTC(year - 1, 9, 1));
  if (month < 6) return new Date(Date.UTC(year, 0, 1));
  if (month < 9) return new Date(Date.UTC(year, 3, 1));
  return new Date(Date.UTC(year, 6, 1));
}

/**
 * A non-blocking note when that deadline has already passed. `today` is the
 * Chicago calendar date the form passes in (see `chicagoToday`). The deadline
 * day itself is still on time.
 */
export function quarterlyDeadlineNotice(start: string, today: Date | string): string | null {
  const deadline = quarterSubmissionDeadline(start);
  const todayDate = today instanceof Date ? today : parseSheetDate(today);
  if (!deadline || !todayDate) return null;
  if (todayDate.getTime() <= deadline.getTime()) return null;
  return QUARTERLY_DEADLINE_NOTICE;
}

/**
 * Lead-time and quarterly notices for the chosen date. The lead-time sentence
 * stays as `leadTimeNotice` writes it. When both apply, the quarter line does
 * not repeat the Monday staff meeting.
 */
export function eventDateNotices(scope: string, start: string, today: Date | string): string[] {
  const lead = leadTimeNotice(scope, start, today);
  if (!quarterlyDeadlineNotice(start, today)) return lead ? [lead] : [];
  if (!lead) return [QUARTERLY_DEADLINE_NOTICE];
  return [lead, QUARTERLY_DEADLINE_ALSO_NOTICE];
}

export function flaggedNeeds(plan: Pick<EventPlan, EventNeedKey>): string[] {
  return EVENT_NEEDS.filter((need) => plan[need.key]).map((need) => need.label);
}

export function eventNeedDetails(plan: EventPlan): { label: string; detail: string }[] {
  const rows: { label: string; detail: string }[] = [];
  if (plan.room) rows.push({ label: "Room", detail: plan.roomNotes });
  if (plan.production) rows.push({ label: "Production", detail: plan.productionNotes });
  if (plan.childcare) rows.push({ label: "Childcare", detail: plan.childcareAges ? `Ages: ${plan.childcareAges}` : "" });
  if (plan.security) rows.push({ label: "Security/Medical", detail: plan.securityNotes });
  if (plan.food) rows.push({ label: "Food/Hospitality", detail: plan.foodNotes });
  if (plan.budget) {
    rows.push({
      label: "Budget",
      detail: [plan.estimatedCost ? `Estimated cost ${plan.estimatedCost}` : "", plan.budgetNotes].filter(Boolean).join(". "),
    });
  }
  if (plan.volunteers) rows.push({ label: "Volunteers", detail: plan.volunteerNotes });
  if (plan.registration) {
    rows.push({
      label: "Registration",
      detail: [
        plan.registrationFee ? `Fee ${plan.registrationFee}` : "",
        plan.registrationCap ? `Cap ${plan.registrationCap}` : "",
        plan.registrationNotes,
      ]
        .filter(Boolean)
        .join(". "),
    });
  }
  return rows;
}

/** "Fri, Mar 6 · 6:00 PM–8:00 PM", or a range when the event covers more than one day. */
export function eventWhen(plan: Pick<EventPlan, "startDate" | "endDate" | "startTime" | "endTime">): string {
  const start = formatFriendly(plan.startDate);
  const end = plan.endDate && plan.endDate !== plan.startDate ? formatFriendly(plan.endDate) : "";
  const dates = end ? `${start}–${end}` : start;
  const from = plan.startTime ? clockLabel(plan.startTime) : "";
  const to = plan.endTime ? clockLabel(plan.endTime) : "";
  const times = from && to ? `${from}–${to}` : from || to;
  return [dates, times].filter(Boolean).join(" · ");
}

export function sortEventPlans(plans: EventPlan[]): EventPlan[] {
  return [...plans].sort((a, b) => {
    const left = parseSheetDate(a.startDate)?.getTime() ?? Number.MAX_SAFE_INTEGER;
    const right = parseSheetDate(b.startDate)?.getTime() ?? Number.MAX_SAFE_INTEGER;
    if (left !== right) return left - right;
    return a.name.localeCompare(b.name);
  });
}

/** Submitted and booking wait on an admin. An open wrap-up waits on the Event Lead. */
export function eventPlanWaiting(plan: EventPlan, person: StaffMember): boolean {
  if (plan.status === "Submitted / Needs Approval" || plan.status === "Approved / Booking") return isAdmin(person);
  if (plan.status === "Wrap-Up / Done") {
    const open = !plan.thankTeam || !plan.receiptsIn || !plan.recapSaved;
    return open && namesMatch(plan.lead, person.name);
  }
  return false;
}

export function wrapUpDoneCount(plan: Pick<EventPlan, "thankTeam" | "receiptsIn" | "recapSaved">): number {
  return [plan.thankTeam, plan.receiptsIn, plan.recapSaved].filter(Boolean).length;
}

/** Values for the form controls. A one-day event leaves the end date blank. */
export function toEventPlanForm(plan: EventPlan) {
  return {
    name: plan.name,
    lead: plan.lead,
    scope: plan.scope,
    startDate: toInputDate(plan.startDate),
    endDate: plan.endDate && plan.endDate !== plan.startDate ? toInputDate(plan.endDate) : "",
    startTime: toTimeInput(plan.startTime),
    endTime: toTimeInput(plan.endTime),
    attendance: plan.attendance,
    minors: plan.minors === "No" ? "No" : "Yes",
    purpose: plan.purpose,
    seniorPastor: plan.seniorPastor,
    pastoralLeadership: plan.pastoralLeadership,
    room: plan.room,
    roomNotes: plan.roomNotes,
    production: plan.production,
    productionNotes: plan.productionNotes,
    childcare: plan.childcare,
    childcareAges: plan.childcareAges,
    security: plan.security,
    securityNotes: plan.securityNotes,
    food: plan.food,
    foodNotes: plan.foodNotes,
    budget: plan.budget,
    estimatedCost: plan.estimatedCost,
    budgetNotes: plan.budgetNotes,
    volunteers: plan.volunteers,
    volunteerNotes: plan.volunteerNotes,
    registration: plan.registration,
    registrationFee: plan.registrationFee,
    registrationCap: plan.registrationCap,
    registrationNotes: plan.registrationNotes,
  };
}

/** Checks an Event Plan and writes the fields the Event Board stores. */
export function eventPlanDraft(input: EventPlanInput, today: Date, options: { allowPast?: boolean } = {}): EventPlanDraft {
  const name = clip(input.name.replace(/\s+/g, " "), 160, "the event name");
  if (!name) throw new HubError("What is the event called?");
  const lead = clip(input.lead.replace(/\s+/g, " "), 120, "the Event Lead");
  if (!lead) throw new HubError("Who is the Event Lead?");

  const scope = scopeOf(input.scope);
  if (!scope) throw new HubError("Choose the event scope.");

  if (!input.startDate.trim()) throw new HubError("Pick the start date.");
  const startDate = toSheetDate(input.startDate);
  const start = parseSheetDate(startDate);
  if (!start) throw new HubError("Pick the start date.");
  const earliest = options.allowPast ? addUtcDays(today, -730) : today;
  if (start.getTime() < earliest.getTime()) {
    throw new HubError(options.allowPast ? "Pick a date within the last two years." : "That date has already passed.");
  }
  if (start.getTime() > addUtcDays(today, 730).getTime()) throw new HubError("Pick a date within the next two years.");

  let endDate = startDate;
  if (input.endDate.trim()) {
    endDate = toSheetDate(input.endDate);
    const end = parseSheetDate(endDate);
    if (!end) throw new HubError("Pick the end date.");
    if (end.getTime() < start.getTime()) throw new HubError("The end date needs to be on or after the start date.");
    if (end.getTime() > addUtcDays(today, 730).getTime()) throw new HubError("Pick a date within the next two years.");
  }

  const startMinutes = minutes(input.startTime);
  const endMinutes = minutes(input.endTime);
  if (startMinutes === null || endMinutes === null) throw new HubError("Add a start and end time.");
  if (endDate === startDate && endMinutes <= startMinutes) throw new HubError("The end time needs to be after the start time.");

  const attendance = Number(input.attendance.replace(/,/g, "").trim());
  if (!Number.isInteger(attendance) || attendance < 0 || attendance > 20000) {
    throw new HubError("Expected attendance needs to be a whole number.");
  }

  const minors = input.minors.trim();
  if (minors !== "Yes" && minors !== "No") throw new HubError("Say whether minors will attend.");
  if (scope.value === OFF_CAMPUS_SCOPE && minors !== "Yes") {
    throw new HubError("An off-campus trip with minors is Yes for minors. Choose another scope if no minors are coming.");
  }

  const purpose = clip(input.purpose, 800, "the purpose");
  if (!purpose) throw new HubError("Say who it is for, and what next step you want them to take.");

  const roomNotes = input.room ? clip(input.roomNotes, 1000, "the room notes") : "";
  if (input.room && !roomNotes) throw new HubError("Where is it, and how should the room be set?");
  const productionNotes = input.production ? clip(input.productionNotes, 1000, "the production notes") : "";
  const childcareAges = input.childcare ? clip(input.childcareAges.replace(/\s+/g, " "), 200, "the age groups") : "";
  if (input.childcare && !childcareAges) throw new HubError("Add the age groups only. Leave out children's names.");
  const securityNotes = input.security ? clip(input.securityNotes, 1000, "the security notes") : "";
  const foodNotes = input.food ? clip(input.foodNotes, 1000, "the food notes") : "";
  const estimatedCost = input.budget ? clip(input.estimatedCost.replace(/\s+/g, " "), 40, "the estimated cost") : "";
  if (input.budget && !estimatedCost) throw new HubError("Add the estimated cost, or a short note like Not sure yet.");
  const budgetNotes = input.budget ? clip(input.budgetNotes, 1000, "the budget notes") : "";
  const volunteerNotes = input.volunteers ? clip(input.volunteerNotes, 1000, "the volunteer notes") : "";
  if (input.volunteers && !volunteerNotes) throw new HubError("List the volunteer roles, shifts, and head count.");
  const registrationFee = input.registration ? clip(input.registrationFee.replace(/\s+/g, " "), 40, "the fee") : "";
  let registrationCap = "";
  if (input.registration && input.registrationCap.trim()) {
    const cap = Number(input.registrationCap.replace(/,/g, "").trim());
    if (!Number.isInteger(cap) || cap < 1 || cap > 20000) throw new HubError("The registration cap needs to be a whole number, or left blank.");
    registrationCap = String(cap);
  }
  const registrationNotes = input.registration ? clip(input.registrationNotes, 1000, "the registration notes") : "";

  return {
    name,
    lead,
    scope: scope.value,
    startDate,
    endDate,
    startTime: clockLabel(input.startTime),
    endTime: clockLabel(input.endTime),
    attendance: String(attendance),
    minors,
    purpose,
    seniorPastor: input.seniorPastor,
    pastoralLeadership: input.pastoralLeadership,
    room: input.room,
    roomNotes,
    production: input.production,
    productionNotes,
    childcare: input.childcare,
    childcareAges,
    security: input.security,
    securityNotes,
    food: input.food,
    foodNotes,
    budget: input.budget,
    estimatedCost,
    budgetNotes,
    volunteers: input.volunteers,
    volunteerNotes,
    registration: input.registration,
    registrationFee,
    registrationCap,
    registrationNotes,
  };
}
