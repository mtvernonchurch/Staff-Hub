import type { DeskRequest, GraphicsRequest, StaffMember, TimeAway } from "@/lib/data/types";
import { isAdmin } from "@/lib/domain/access";
import { formatFriendly, isClosedStatus, parseSheetDate } from "@/lib/domain/dates";
import { awayWaitingOn, decidesAway, isShortNotice } from "@/lib/domain/desk";
import { canDecideGraphics, canHandleGraphics, graphicsStatusLabel } from "@/lib/domain/graphics-request";
import { namesMatch, normalizeEmail } from "@/lib/domain/people";
import { allowedRequestStatuses, isCalendarRequest, isMaintenanceRequest, isSocialRequest, isSupplyOrder, routedNeed } from "@/lib/domain/permissions";

/** The general request form. Graphics and social media posts each have their own form. */
export const GENERAL_REQUEST_CHANNELS = ["Weekly email", "Text message", "Website", "Sunday announcement"] as const;

export type DeskKind = "request" | "graphics" | "social" | "away" | "supplies" | "calendar" | "maintenance";

/** One row on the Requests page, whatever kind of request it is. */
export type DeskRow = {
  kind: DeskKind;
  id: string;
  title: string;
  href: string;
  status: string;
  requestedBy: string;
  /** Who has it now, in words. */
  handler: string;
  /** "needed Fri, Dec 4" or the dates away. */
  when: string;
  updated: string;
  shortNotice: boolean;
  /** A file was dropped in with the request. */
  hasFile: boolean;
  finished: boolean;
  waitingOn: (person: StaffMember) => boolean;
  /** The one-tap check this person can use on the row: finish it, approve it, or nothing. */
  quick: (person: StaffMember) => QuickAction | null;
};

/** One tap from a request list: "done" finishes the request, "approve" approves what's waiting on you. */
export type QuickAction = "done" | "approve";

/** What a quick check does to a request someone sent (any form but graphics and time away). */
export function quickForRequest(person: StaffMember, row: DeskRequest): QuickAction | null {
  const allowed = allowedRequestStatuses(person, row);
  if (allowed.includes("Approved")) return "approve";
  if (allowed.includes("Done")) return "done";
  return null;
}

/** Graphics: the person who asked approves a draft; whoever handles graphics can check it off as done. */
export function quickForGraphics(person: StaffMember, row: GraphicsRequest, owner: string): QuickAction | null {
  const phase = graphicsStatusLabel(row.status);
  if (phase === "Ready for review") return canDecideGraphics(person, row) ? "approve" : null;
  if (["Received", "In progress", "Changes requested"].includes(phase) && canHandleGraphics(person, row, owner)) return "done";
  return null;
}

export const KIND_LABEL: Record<DeskKind, string> = {
  request: "Email, text, web, or Sunday",
  graphics: "Graphics",
  social: "Social media",
  away: "Time away",
  supplies: "Office supplies",
  calendar: "Calendar",
  maintenance: "Maintenance",
};

const FINISHED = ["Done", "Declined", "Withdrawn", "Denied"];

function finished(status: string): boolean {
  return FINISHED.includes(status) || isClosedStatus(status);
}

export function waitingOnRequest(person: StaffMember, row: DeskRequest): boolean {
  if (finished(row.status)) return false;
  if (routedNeed(row)) {
    const open = isSupplyOrder(row) ? ["New", "Ordered"] : isMaintenanceRequest(row) || isSocialRequest(row) ? ["New", "In progress"] : ["New"];
    if (!open.includes(row.status)) return false;
    return row.assignedTo ? namesMatch(person.name, row.assignedTo) : isAdmin(person);
  }
  // A draft ready for review waits on the person who asked.
  if (row.status === "Ready for review") return namesMatch(person.name, row.requestedBy);
  if (!["New", "In progress", "Changes requested", "Approved"].includes(row.status)) return false;
  // Once it's assigned, it sits only on that person's list. Until then, an admin needs to pick it up.
  return row.assignedTo ? namesMatch(person.name, row.assignedTo) : isAdmin(person);
}

export function waitingOnGraphics(person: StaffMember, row: GraphicsRequest): boolean {
  if (row.status === "Approved" || row.status === "Done" || finished(row.status)) return false;
  if (row.status === "Ready for review") {
    return namesMatch(person.name, row.requestedBy) || normalizeEmail(person.email) === normalizeEmail(row.requesterEmail ?? "");
  }
  if (row.assignedTo) return namesMatch(person.name, row.assignedTo);
  return isAdmin(person);
}

function handlerName(assignedTo: string, status: string): string {
  if (finished(status)) return "";
  return assignedTo ? `${assignedTo} has it` : "Not assigned yet";
}

export function deskRows(
  requests: DeskRequest[],
  graphics: GraphicsRequest[],
  away: TimeAway[],
  today: Date,
  options: { awayApprover?: string; graphicsOwner?: string } = {},
): DeskRow[] {
  const approver = options.awayApprover ?? "";
  const graphicsOwnerName = options.graphicsOwner ?? "";
  const rows: DeskRow[] = [
    ...requests.map((row) => ({
      kind: isSupplyOrder(row)
        ? ("supplies" as const)
        : isCalendarRequest(row)
          ? ("calendar" as const)
          : isMaintenanceRequest(row)
            ? ("maintenance" as const)
            : isSocialRequest(row)
              ? ("social" as const)
              : ("request" as const),
      id: row.id,
      title: row.title,
      href: `/requests/${row.id}`,
      status: row.status,
      requestedBy: row.requestedBy,
      handler: row.status === "Ready for review" ? `Waiting on ${row.requestedBy} to review` : handlerName(row.assignedTo, row.status),
      when: row.neededBy ? `${isCalendarRequest(row) ? "on" : isSocialRequest(row) ? "post" : "needed"} ${formatFriendly(row.neededBy)}` : "no set date",
      updated: row.updated || row.created,
      shortNotice: !finished(row.status) && Boolean(row.neededBy) && isShortNotice(row.neededBy, today),
      hasFile: Boolean(row.file),
      finished: finished(row.status),
      waitingOn: (person: StaffMember) => waitingOnRequest(person, row),
      quick: (person: StaffMember) => (finished(row.status) ? null : quickForRequest(person, row)),
    })),
    ...graphics.map((row) => ({
      kind: "graphics" as const,
      id: row.id,
      title: row.event,
      href: `/requests/graphics/${row.id}`,
      status: graphicsStatusLabel(row.status),
      requestedBy: row.requestedBy,
      handler:
        row.status === "Approved" || row.status === "Done"
          ? row.approvedBy ? `Approved by ${row.approvedBy}` : ""
          : row.status === "Ready for review"
            ? `Waiting on ${row.requestedBy} to review`
            : row.status === "Changes requested"
              ? `Waiting on ${row.assignedTo || "comms"} for a new draft`
              : handlerName(row.assignedTo, graphicsStatusLabel(row.status)),
      when: row.neededBy ? `needed ${formatFriendly(row.neededBy)}` : "no set date",
      updated: row.updated || row.created,
      shortNotice: row.status !== "Approved" && row.status !== "Done" && Boolean(row.neededBy) && isShortNotice(row.neededBy, today),
      hasFile: Boolean(row.file),
      finished: row.status === "Approved" || row.status === "Done",
      waitingOn: (person: StaffMember) => waitingOnGraphics(person, row),
      quick: (person: StaffMember) => quickForGraphics(person, row, graphicsOwnerName),
    })),
    ...away.map((row) => ({
      kind: "away" as const,
      id: row.id,
      title: `${row.kind}${row.halfDay ? " · half day" : ""}`,
      href: `/requests/away/${row.id}`,
      status: row.status,
      requestedBy: row.requestedBy,
      handler:
        row.status === "Pending" ? `Waiting on ${awayWaitingOn(row, approver)}`
        : row.status === "Needs changes" ? `Waiting on ${row.requestedBy}` : "",
      when: `${formatFriendly(row.start)}${row.end && row.end !== row.start ? `–${formatFriendly(row.end)}` : ""}`,
      updated: row.updated || row.created,
      shortNotice: false,
      hasFile: Boolean(row.file),
      // Time away stays on the list until it is decided. Sent back with a note, it waits on the person who asked.
      finished: row.status !== "Pending" && row.status !== "Needs changes",
      waitingOn: (person: StaffMember) =>
        row.status === "Pending" ? decidesAway(person, row, approver)
        : row.status === "Needs changes" && namesMatch(person.name, row.requestedBy),
      quick: (person: StaffMember) => (row.status === "Pending" && decidesAway(person, row, approver) ? ("approve" as const) : null),
    })),
  ];
  return rows.sort((a, b) => (parseSheetDate(b.updated)?.getTime() ?? 0) - (parseSheetDate(a.updated)?.getTime() ?? 0));
}

/** Colour for a status tag. Words always say the status too. */
export function statusTone(status: string): "new" | "working" | "review" | "changes" | "good" | "stopped" | "quiet" {
  switch (status) {
    case "New":
    case "Received":
      return "new";
    case "In progress":
    case "Ordered":
      return "working";
    case "Ready for review":
    case "Pending":
      return "review";
    case "Changes requested":
    case "Needs changes":
      return "changes";
    case "Approved":
    case "Done":
      return "good";
    case "Declined":
    case "Denied":
    case "Canceled":
      return "stopped";
    case "Submitted":
    case "Submitted / Needs Approval":
      return "review";
    case "Scheduled":
      return "working";
    case "Approved / Booking":
    case "On Calendar / Preparing":
      return "working";
    case "Wrap-Up / Done":
      return "good";
    default:
      return "quiet";
  }
}
