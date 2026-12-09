import type { GraphicsRequest, StaffMember, TimeAway, WorkStatus } from "@/lib/data/types";
import type { Deps } from "@/lib/services/hub";
import { isAdmin } from "@/lib/domain/access";
import {
  AWAY_APPROVER_SETTING,
  AWAY_KINDS,
  GRAPHICS_NEEDS,
  GRAPHICS_OWNER_SETTING,
  GRAPHICS_PLATFORMS,
  GRAPHICS_STATUSES,
  CALENDAR_OWNER_SETTING,
  MAINTENANCE_OWNER_SETTING,
  SOCIAL_OWNER_SETTING,
  SUPPLIES_OWNER_SETTING,
  WORK_PLACES,
  awayWaitingOn,
  decidesAway,
  splitList,
} from "@/lib/domain/desk";
import { chicagoToday, formatUsDate, parseSheetDate, sameDay, toSheetDate } from "@/lib/domain/dates";
import { newId } from "@/lib/domain/ids";
import { safeHttps } from "@/lib/domain/links";
import { namesMatch } from "@/lib/domain/people";
import { graphicsRequestDraft } from "@/lib/domain/graphics-request";
import { HubError } from "@/lib/hub-error";
import { announce } from "@/lib/notify";

function assertActive(actor: StaffMember) {
  if (!actor.active) throw new HubError("Your staff record is inactive. Ask an admin to turn it back on.");
}

function day(deps: Deps): string {
  return formatUsDate(deps.today ?? chicagoToday());
}

function limit(value: string, max: number, label: string): string {
  const trimmed = value.trim();
  if (trimmed.length > max) throw new HubError(`${label} needs to stay under ${max.toLocaleString("en-US")} characters.`);
  return trimmed;
}

async function activeOwner(deps: Deps, name: string): Promise<string> {
  const staff = await deps.store.listStaff();
  const match = staff.filter((person) => person.active).find((person) => namesMatch(person.name, name));
  if (!match) throw new HubError("Choose an active staff member.");
  return match.name;
}

function picked<T extends string>(chosen: string[], allowed: readonly T[], label: string): string {
  const values = allowed.filter((item) => chosen.includes(item));
  if (values.length === 0) throw new HubError(`Choose at least one ${label}.`);
  return values.join(", ");
}

function httpsList(value: string): string {
  const links = splitList(value);
  return links
    .map((link) => {
      const safe = safeHttps(link);
      if (!safe) throw new HubError("Each link needs to start with https://");
      return safe;
    })
    .join("\n");
}

export async function graphicsOwner(deps: Pick<Deps, "store">): Promise<string> {
  const settings = await deps.store.listSettings();
  return settings.find((row) => row.key === GRAPHICS_OWNER_SETTING)?.value.trim() ?? "";
}

export async function setGraphicsOwner(deps: Deps, name: string): Promise<void> {
  assertActive(deps.actor);
  if (!isAdmin(deps.actor)) throw new HubError("Only an admin can choose who receives graphics requests.");
  const owner = await activeOwner(deps, name);
  await deps.store.setSetting(GRAPHICS_OWNER_SETTING, owner);
}

async function ownerSetting(deps: Pick<Deps, "store">, key: string): Promise<string> {
  const settings = await deps.store.listSettings();
  return settings.find((row) => row.key === key)?.value.trim() ?? "";
}

async function setOwnerSetting(deps: Deps, key: string, name: string, what: string): Promise<void> {
  assertActive(deps.actor);
  if (!isAdmin(deps.actor)) throw new HubError(`Only an admin can choose who receives ${what}.`);
  const owner = await activeOwner(deps, name);
  await deps.store.setSetting(key, owner);
}

export async function supplyOwner(deps: Pick<Deps, "store">): Promise<string> {
  return ownerSetting(deps, SUPPLIES_OWNER_SETTING);
}

export async function setSupplyOwner(deps: Deps, name: string): Promise<void> {
  await setOwnerSetting(deps, SUPPLIES_OWNER_SETTING, name, "office supply orders");
}

export async function calendarOwner(deps: Pick<Deps, "store">): Promise<string> {
  return ownerSetting(deps, CALENDAR_OWNER_SETTING);
}

export async function setCalendarOwner(deps: Deps, name: string): Promise<void> {
  await setOwnerSetting(deps, CALENDAR_OWNER_SETTING, name, "calendar requests");
}

export async function maintenanceOwner(deps: Pick<Deps, "store">): Promise<string> {
  return ownerSetting(deps, MAINTENANCE_OWNER_SETTING);
}

export async function setMaintenanceOwner(deps: Deps, name: string): Promise<void> {
  await setOwnerSetting(deps, MAINTENANCE_OWNER_SETTING, name, "maintenance requests");
}

export async function socialOwner(deps: Pick<Deps, "store">): Promise<string> {
  return ownerSetting(deps, SOCIAL_OWNER_SETTING);
}

export async function setSocialOwner(deps: Deps, name: string): Promise<void> {
  await setOwnerSetting(deps, SOCIAL_OWNER_SETTING, name, "social media requests");
}

/** Who approves time away, if they are still on staff. Blank means any admin. */
export async function awayApprover(deps: Pick<Deps, "store">): Promise<string> {
  const name = await ownerSetting(deps, AWAY_APPROVER_SETTING);
  if (!name) return "";
  const staff = await deps.store.listStaff();
  return staff.find((person) => person.active && namesMatch(person.name, name))?.name ?? "";
}

export async function setAwayApprover(deps: Deps, name: string): Promise<void> {
  assertActive(deps.actor);
  if (!isAdmin(deps.actor)) throw new HubError("Only an admin can choose who approves time away.");
  const approver = await activeOwner(deps, name);
  await deps.store.setSetting(AWAY_APPROVER_SETTING, approver);
}

export async function createGraphicsRequest(
  deps: Deps,
  input: {
    ministry: string;
    needed?: string[];
    platforms?: string[];
    event: string;
    eventDate: string;
    neededBy: string;
    description: string;
    links: string;
    /** Set by the graphics form. When present, the stricter field checks run. */
    purpose?: string;
    name?: string;
    email?: string;
    placements?: string[];
    eventTime?: string;
    location?: string;
    wording?: string;
    notes?: string;
  },
  options: { saveFile?: (label: string) => Promise<string> } = {},
): Promise<GraphicsRequest> {
  assertActive(deps.actor);
  const full = input.purpose !== undefined ? graphicsRequestDraft({
    name: input.name ?? deps.actor.name,
    email: input.email ?? deps.actor.email,
    ministry: input.ministry,
    event: input.event,
    purpose: input.purpose,
    eventDate: input.eventDate,
    eventTime: input.eventTime ?? "",
    location: input.location ?? "",
    placements: input.placements ?? [],
    wording: input.wording ?? input.description,
    neededBy: input.neededBy,
    links: input.links,
    notes: input.notes ?? "",
  }) : null;
  const ministry = full ? full.ministry : input.ministry.trim();
  if (!full && !ministry) throw new HubError("Choose a ministry.");
  const ministries = await deps.store.listMinistries();
  if (!full && ministries.length > 0 && !ministries.some((row) => namesMatch(row.ministry, ministry))) {
    throw new HubError("Choose a ministry from the list.");
  }
  const event = full ? full.event : limit(input.event, 160, "What it's for");
  if (!event) throw new HubError("Say what the graphic is for.");
  const description = full ? full.wording : limit(input.description, 2000, "Description");
  if (!description && !full) throw new HubError("Add the copy or a description of what you need.");
  // The request is listed under whoever asked, so the name has to be someone on staff.
  // It's usually the signed-in person; someone can also send one for a coworker.
  let requestedBy = deps.actor.name;
  if (full && !namesMatch(full.name, deps.actor.name)) {
    const person = (await deps.store.listStaff()).find((row) => row.active && namesMatch(row.name, full.name));
    if (!person) throw new HubError("Use the name of someone on staff, so the request shows up on their list.");
    requestedBy = person.name;
  }
  const configured = await graphicsOwner(deps);
  let assignedTo = "";
  if (configured) {
    const staff = await deps.store.listStaff();
    assignedTo = staff.find((person) => person.active && namesMatch(person.name, configured))?.name ?? "";
  }
  const row: GraphicsRequest = {
    id: newId("gfx"),
    requestedBy,
    requesterEmail: full ? full.email : deps.actor.email,
    ministry,
    needed: full ? full.purpose : picked(input.needed ?? [], GRAPHICS_NEEDS, "thing you need"),
    platforms: full ? full.placements : picked(input.platforms ?? [], GRAPHICS_PLATFORMS, "platform"),
    event,
    // Either date can be left blank on the older form. The new form requires a deadline.
    eventDate: full ? full.eventDate : input.eventDate.trim() ? toSheetDate(input.eventDate) : "",
    eventTime: full ? full.eventTime : "",
    location: full ? full.location : "",
    neededBy: full ? full.neededBy : input.neededBy.trim() ? toSheetDate(input.neededBy) : "",
    description,
    notes: full ? full.notes : "",
    links: httpsList(input.links),
    status: "New",
    assignedTo,
    created: day(deps),
    updated: day(deps),
    // Saved last, once every check above has passed.
    file: options.saveFile ? await options.saveFile(event) : "",
  };
  await deps.store.createGraphicsRequest(row);
  await announce(deps, { type: "graphics.created", request: row });
  return row;
}

export async function updateGraphicsRequest(
  deps: Deps,
  id: string,
  input: { status?: string; assignedTo?: string },
): Promise<void> {
  assertActive(deps.actor);
  const existing = (await deps.store.listGraphicsRequests()).find((row) => row.id === id);
  if (!existing) throw new HubError("That graphics request is no longer on the list.");
  const next: Partial<GraphicsRequest> = {};
  if (input.assignedTo !== undefined && !namesMatch(input.assignedTo, existing.assignedTo)) {
    if (!isAdmin(deps.actor)) throw new HubError("Only an admin can reassign a graphics request.");
    next.assignedTo = input.assignedTo.trim() ? await activeOwner(deps, input.assignedTo) : "";
  }
  if (input.status !== undefined && input.status !== existing.status) {
    if (!(GRAPHICS_STATUSES as readonly string[]).includes(input.status)) throw new HubError("That is not a graphics status.");
    const canMove = isAdmin(deps.actor) || namesMatch(deps.actor.name, existing.assignedTo);
    if (!canMove) throw new HubError("The person assigned to graphics requests can update the status.");
    next.status = input.status;
  }
  if (Object.keys(next).length > 0) next.updated = day(deps);
  await deps.store.updateGraphicsRequest(id, next);
  if (Object.keys(next).length > 0) await announce(deps, { type: "graphics.updated", before: existing, after: { ...existing, ...next } });
}

type AwayInput = { kind: string; start: string; end: string; halfDay: boolean; notes: string; coverage: string };

/** Checks the time away form and gives back the fields to save. */
async function awayFields(deps: Deps, input: AwayInput) {
  if (!(AWAY_KINDS as readonly string[]).includes(input.kind)) throw new HubError("Choose a type of time away.");
  const start = toSheetDate(input.start);
  const end = input.halfDay ? start : toSheetDate(input.end);
  const startAt = parseSheetDate(start);
  const endAt = parseSheetDate(end);
  if (!startAt || !endAt || endAt.getTime() < startAt.getTime()) {
    throw new HubError("The end date needs to be on or after the start date.");
  }
  let coverage = input.coverage.trim();
  if (coverage) coverage = await activeOwner(deps, coverage);
  return { kind: input.kind, start, end, halfDay: input.halfDay, notes: limit(input.notes, 1000, "Notes"), coverage };
}

export async function createTimeAway(
  deps: Deps,
  input: AwayInput,
  options: { saveFile?: (label: string) => Promise<string> } = {},
): Promise<TimeAway> {
  assertActive(deps.actor);
  const fields = await awayFields(deps, input);
  const row: TimeAway = {
    id: newId("away"),
    requestedBy: deps.actor.name,
    ...fields,
    status: "Pending",
    created: day(deps),
    updated: day(deps),
    // Saved last, once every check above has passed.
    file: options.saveFile ? await options.saveFile(`${deps.actor.name} ${input.kind}`) : "",
  };
  await deps.store.createTimeAway(row);
  await announce(deps, { type: "away.created", away: row, approver: await awayApprover(deps) });
  return row;
}

async function findAway(deps: Deps, id: string): Promise<TimeAway> {
  const existing = (await deps.store.listTimeAway()).find((row) => row.id === id);
  if (!existing) throw new HubError("That time away request is no longer on the list.");
  return existing;
}

async function assertDecides(deps: Deps, existing: TimeAway): Promise<string> {
  const approver = await awayApprover(deps);
  if (!decidesAway(deps.actor, existing, approver)) {
    throw new HubError(namesMatch(deps.actor.name, existing.requestedBy)
      ? "Someone else approves your own time away."
      : `This request goes to ${awayWaitingOn(existing, approver)} to approve.`);
  }
  return approver;
}

/** What happened with the Google calendar when time away was approved. */
export type CalendarResult = { added: boolean; problem?: string };

/**
 * Puts approved time away on the Staff Time Off calendar and saves the event id.
 * A calendar problem never undoes the approval: it is reported so it can be retried.
 */
async function addToCalendar(deps: Deps, row: TimeAway): Promise<CalendarResult> {
  if (!deps.calendar) return { added: false };
  try {
    const calendarEvent = await deps.calendar.addTimeOff(row);
    await deps.store.updateTimeAway(row.id, { calendarEvent });
    return { added: true };
  } catch (error) {
    if (!(error instanceof HubError)) console.error(error instanceof Error ? error.message : error);
    return { added: false, problem: error instanceof HubError ? error.message : "Google Calendar didn't respond. Try again in a minute." };
  }
}

export async function decideTimeAway(deps: Deps, id: string, status: string): Promise<CalendarResult> {
  assertActive(deps.actor);
  if (status !== "Approved" && status !== "Denied") throw new HubError("Approve or deny the request.");
  const existing = await findAway(deps, id);
  await assertDecides(deps, existing);
  if (existing.status !== "Pending") {
    throw new HubError(existing.status === "Needs changes"
      ? `This went back to ${existing.requestedBy} with your note. It comes back to you once they send it again.`
      : "This request has already been decided.");
  }
  await deps.store.updateTimeAway(id, { status, updated: day(deps) });
  const decided = { ...existing, status };
  await announce(deps, { type: "away.decided", away: decided });
  return status === "Approved" ? addToCalendar(deps, decided) : { added: false };
}

/** The approver sends time away back to the person who asked, with a note (a question, or different dates). */
export async function noteTimeAway(deps: Deps, id: string, note: string): Promise<void> {
  assertActive(deps.actor);
  const existing = await findAway(deps, id);
  await assertDecides(deps, existing);
  if (existing.status !== "Pending") throw new HubError("Only a request waiting on you can be sent back with a note.");
  const approverNote = limit(note, 1000, "Note");
  if (!approverNote) throw new HubError("Write a note to send back.");
  await deps.store.updateTimeAway(id, { status: "Needs changes", approverNote, updated: day(deps) });
  await announce(deps, { type: "away.noted", away: { ...existing, status: "Needs changes", approverNote }, from: deps.actor.name });
}

/** The person who asked updates time away that came back with a note, and sends it to be approved again. */
export async function resendTimeAway(deps: Deps, id: string, input: AwayInput): Promise<void> {
  assertActive(deps.actor);
  const existing = await findAway(deps, id);
  if (!namesMatch(deps.actor.name, existing.requestedBy)) throw new HubError("Only the person who asked can update this request.");
  if (existing.status !== "Needs changes") throw new HubError("This request isn't waiting on changes from you.");
  const fields = await awayFields(deps, input);
  await deps.store.updateTimeAway(id, { ...fields, status: "Pending", updated: day(deps) });
  await announce(deps, { type: "away.resent", away: { ...existing, ...fields, status: "Pending" }, approver: await awayApprover(deps) });
}

/** Tries the Staff Time Off calendar again for approved time away that isn't on it yet. */
export async function addTimeAwayToCalendar(deps: Deps, id: string): Promise<CalendarResult> {
  assertActive(deps.actor);
  const existing = await findAway(deps, id);
  const approver = await awayApprover(deps);
  if (!decidesAway(deps.actor, existing, approver) && !isAdmin(deps.actor)) {
    throw new HubError("Only the approver or an admin can add this to the calendar.");
  }
  if (existing.status !== "Approved") throw new HubError("Only approved time away goes on the calendar.");
  if (existing.calendarEvent) return { added: true };
  return addToCalendar(deps, existing);
}

export async function setWorkStatus(deps: Deps, input: { place: string; note: string }): Promise<WorkStatus> {
  assertActive(deps.actor);
  if (!(WORK_PLACES as readonly string[]).includes(input.place)) throw new HubError("Choose where you are working.");
  const date = day(deps);
  const note = limit(input.note, 200, "Note");
  const existing = (await deps.store.listWorkStatuses()).find(
    (row) => namesMatch(row.staff, deps.actor.name) && sameDay(row.date, date),
  );
  if (existing) {
    await deps.store.updateWorkStatus(existing.id, { place: input.place, note });
    return { ...existing, place: input.place, note };
  }
  const row: WorkStatus = {
    id: newId("work"),
    date,
    staff: deps.actor.name,
    place: input.place,
    note,
  };
  await deps.store.createWorkStatus(row);
  return row;
}
