import type { ActionItem, ChecklistItem, DeskRequest, MinistryUpdate, StaffMember } from "@/lib/data/types";
import { isAdmin } from "@/lib/domain/access";
import { namesMatch } from "@/lib/domain/people";

export function canAssignToOthers(actor: StaffMember): boolean {
  return isAdmin(actor);
}

export function canManageRecords(actor: StaffMember): boolean {
  return isAdmin(actor);
}

export function canEditActionItem(actor: StaffMember, item: Pick<ActionItem, "owner">): boolean {
  return isAdmin(actor) || namesMatch(actor.name, item.owner);
}

export function canEditChecklist(actor: StaffMember, item: Pick<ChecklistItem, "owner">): boolean {
  return isAdmin(actor) || namesMatch(actor.name, item.owner);
}

export function canEditMinistryUpdate(actor: StaffMember, update: Pick<MinistryUpdate, "submittedBy">): boolean {
  return isAdmin(actor) || namesMatch(actor.name, update.submittedBy);
}

export function canWithdrawRequest(actor: StaffMember, request: Pick<DeskRequest, "requestedBy" | "status">): boolean {
  if (!namesMatch(actor.name, request.requestedBy)) return false;
  return !["Done", "Declined", "Withdrawn"].includes(request.status);
}

const REQUEST_STATUSES = [
  "New",
  "In progress",
  "Ready for review",
  "Changes requested",
  "Approved",
  "Ordered",
  "Done",
  "Declined",
  "Withdrawn",
] as const;

export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export function isRequestStatus(value: string): value is RequestStatus {
  return (REQUEST_STATUSES as readonly string[]).includes(value);
}

/** Kinds of request that go straight to one person named in Hub Settings, with a short status path. */
export const SUPPLY_NEED = "Office supplies";
export const CALENDAR_NEED = "Calendar";
export const MAINTENANCE_NEED = "Maintenance";
export const SOCIAL_NEED = "Social media";
export const ROUTED_NEEDS = [SUPPLY_NEED, CALENDAR_NEED, MAINTENANCE_NEED, SOCIAL_NEED] as const;
export type RoutedNeed = (typeof ROUTED_NEEDS)[number];

/** Which routed kind a request is, from its "what's needed" cell, or null for a comms request. */
export function routedNeed(request: Partial<Pick<DeskRequest, "needed">>): RoutedNeed | null {
  const needed = (request.needed ?? "").trim();
  return ROUTED_NEEDS.find((need) => need === needed) ?? null;
}

/** An office supply order: the hub keeps these on the Requests tab with "Office supplies" as what's needed. */
export function isSupplyOrder(request: Partial<Pick<DeskRequest, "needed">>): boolean {
  return routedNeed(request) === SUPPLY_NEED;
}

/** A calendar request: a new event, a room reservation, or a change, for the Planning Center calendar. */
export function isCalendarRequest(request: Partial<Pick<DeskRequest, "needed">>): boolean {
  return routedNeed(request) === CALENDAR_NEED;
}

/** A maintenance request: something broken or unsafe in the building or on the grounds. */
export function isMaintenanceRequest(request: Partial<Pick<DeskRequest, "needed">>): boolean {
  return routedNeed(request) === MAINTENANCE_NEED;
}

/** A social media request: a Facebook or Instagram post, for whoever posts for the church. */
export function isSocialRequest(request: Partial<Pick<DeskRequest, "needed">>): boolean {
  return routedNeed(request) === SOCIAL_NEED;
}

/**
 * Routed requests are simple. Whoever has it (or an admin) moves it along:
 * a supply order goes Ordered, then Done when it arrives; a calendar request
 * goes Done once it is on the Planning Center calendar; maintenance and social
 * media can go In progress first, then Done. Any of them can be Declined. The person who asked can withdraw it while it is still New.
 */
function routedStatuses(
  actor: StaffMember,
  request: Pick<DeskRequest, "requestedBy" | "status"> & Partial<Pick<DeskRequest, "assignedTo">>,
  need: RoutedNeed,
): RequestStatus[] {
  const handler = isAdmin(actor) || (Boolean(request.assignedTo) && namesMatch(actor.name, request.assignedTo ?? ""));
  const next = new Set<RequestStatus>();
  if (handler && request.status === "New") {
    if (need === SUPPLY_NEED) next.add("Ordered");
    if (need === MAINTENANCE_NEED || need === SOCIAL_NEED) next.add("In progress");
    // Checking it off as done is always allowed, even an order that was picked up the same day.
    next.add("Done");
    next.add("Declined");
  }
  if (handler && need === SUPPLY_NEED && request.status === "Ordered") next.add("Done");
  if (handler && (need === MAINTENANCE_NEED || need === SOCIAL_NEED) && request.status === "In progress") {
    next.add("Done");
    next.add("Declined");
  }
  if (namesMatch(actor.name, request.requestedBy) && request.status === "New") next.add("Withdrawn");
  return [...next];
}

export function allowedRequestStatuses(
  actor: StaffMember,
  request: Pick<DeskRequest, "requestedBy" | "status"> & Partial<Pick<DeskRequest, "needed" | "assignedTo">>,
): RequestStatus[] {
  const need = routedNeed(request);
  if (need) return routedStatuses(actor, request, need);
  const mine = namesMatch(actor.name, request.requestedBy);
  // An admin, or the person it's assigned to, works the request.
  const handler = isAdmin(actor) || Boolean(request.assignedTo && namesMatch(actor.name, request.assignedTo));
  const next = new Set<RequestStatus>();
  if (handler) {
    if (request.status === "New" || request.status === "Changes requested") {
      next.add("In progress");
      // A quick request can be checked off as done without a draft review.
      next.add("Done");
      next.add("Declined");
    }
    if (request.status === "In progress") {
      next.add("Ready for review");
      // Not every request needs a draft reviewed. Done finishes it and clears it from every list.
      next.add("Done");
      next.add("Declined");
    }
    if (request.status === "Ready for review") next.add("In progress");
    if (request.status === "Approved") next.add("Done");
  }
  if (mine && request.status === "Ready for review") {
    next.add("Approved");
    next.add("Changes requested");
  }
  if (mine && !["Done", "Declined", "Withdrawn"].includes(request.status)) next.add("Withdrawn");
  return [...next];
}
