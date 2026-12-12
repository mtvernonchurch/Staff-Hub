import type { ActionItem, DeskRequest, EventPlan, GraphicsRequest, Meeting, StaffMember, StaffPin, TimeAway } from "@/lib/data/types";
import { isAdmin } from "@/lib/domain/access";
import { formatFriendly } from "@/lib/domain/dates";
import { namesMatch, normalizeEmail } from "@/lib/domain/people";
import { calendarSummary } from "@/lib/domain/calendar-request";
import { decidesAway } from "@/lib/domain/desk";
import { maintenanceSummary } from "@/lib/domain/maintenance-request";
import { isCalendarRequest, isMaintenanceRequest, isSocialRequest, isSupplyOrder } from "@/lib/domain/permissions";
import { socialSummary } from "@/lib/domain/social-request";
import { meetingWhen } from "@/lib/domain/meeting-time";
import { eventWhen } from "@/lib/domain/event-plan";

/** Something happened in the hub that someone else should hear about. */
export type HubEvent =
  | { type: "request.created"; request: DeskRequest }
  | { type: "request.updated"; before: DeskRequest; after: DeskRequest }
  | { type: "graphics.created"; request: GraphicsRequest }
  | { type: "graphics.updated"; before: GraphicsRequest; after: GraphicsRequest }
  | { type: "away.created"; away: TimeAway; approver?: string }
  | { type: "away.noted"; away: TimeAway; from: string }
  | { type: "away.resent"; away: TimeAway; approver?: string }
  | { type: "away.decided"; away: TimeAway }
  | { type: "file.added"; title: string; path: string; requestedBy: string; assignedTo: string }
  | { type: "meeting.moved"; meeting: Meeting }
  | { type: "task.assigned"; item: ActionItem }
  | { type: "pin.posted"; pin: StaffPin }
  | { type: "event.created"; plan: EventPlan }
  | { type: "event.updated"; before: EventPlan; after: EventPlan };

/** One alert for one person. Email and phone push both use these words. */
export type Notice = {
  email: string;
  name: string;
  title: string;
  body: string;
  /** Where the alert opens, relative to the hub, such as /requests/req_123. */
  path: string;
  /** Alerts with the same tag replace each other on a phone. */
  tag: string;
  urgent?: boolean;
};

type Draft = Omit<Notice, "email" | "name">;

function active(staff: StaffMember[]): StaffMember[] {
  return staff.filter((person) => person.active && person.email.trim());
}

function byName(staff: StaffMember[], name: string): StaffMember[] {
  if (!name.trim()) return [];
  return active(staff).filter((person) => namesMatch(person.name, name));
}

function admins(staff: StaffMember[]): StaffMember[] {
  return active(staff).filter(isAdmin);
}

/** The person a request is assigned to, or every admin when no one has it yet. */
function handlers(staff: StaffMember[], assignedTo: string): StaffMember[] {
  const assigned = byName(staff, assignedTo);
  return assigned.length > 0 ? assigned : admins(staff);
}

function dates(start: string, end: string, halfDay: boolean): string {
  const from = formatFriendly(start);
  const range = end && end !== start ? `${from}–${formatFriendly(end)}` : from;
  return halfDay ? `${range} (half day)` : range;
}

function by(neededBy: string): string {
  return neededBy ? ` by ${formatFriendly(neededBy)}` : "";
}

function shorten(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

function to(people: StaffMember[], draft: Draft): Notice[] {
  return people.map((person) => ({ ...draft, email: normalizeEmail(person.email), name: person.name }));
}

function requestNotices(event: Extract<HubEvent, { type: "request.updated" }>, actor: StaffMember, staff: StaffMember[]): Notice[] {
  const { before, after } = event;
  const path = `/requests/${after.id}`;
  const tag = `request-${after.id}`;
  const notices: Notice[] = [];
  if (after.assignedTo && !namesMatch(after.assignedTo, before.assignedTo)) {
    notices.push(
      ...to(byName(staff, after.assignedTo), {
        title: isMaintenanceRequest(after)
          ? `Maintenance assigned to you: ${after.title}`
          : isSocialRequest(after)
            ? `Social post assigned to you: ${after.title}`
            : `Request assigned to you: ${after.title}`,
        body: isMaintenanceRequest(after)
          ? `From ${after.requestedBy}. ${shorten(maintenanceSummary(after.details), 180)}`
          : isSocialRequest(after)
          ? `From ${after.requestedBy}. ${shorten(socialSummary(after.details), 180)}`
          : isCalendarRequest(after)
          ? `From ${after.requestedBy}. ${shorten(calendarSummary(after.details), 180)}`
          : isSupplyOrder(after)
            ? `Office supplies from ${after.requestedBy}, needed${by(after.neededBy)}.`
            : `From ${after.requestedBy}. Needs ${after.needed}${by(after.neededBy)}.`,
        path,
        tag,
      }),
    );
  }
  if (after.status === before.status) return notices;
  const fromRequester = namesMatch(actor.name, after.requestedBy);
  if (fromRequester) {
    const verb =
      after.status === "Approved"
        ? "approved the draft"
        : after.status === "Changes requested"
          ? "asked for changes"
          : after.status === "Withdrawn"
            ? "withdrew the request"
            : `moved it to ${after.status}`;
    notices.push(
      ...to(handlers(staff, after.assignedTo), {
        title: `${after.requestedBy} ${verb}: ${after.title}`,
        body: after.status === "Changes requested" ? "Open the request to see what to change." : `Status is now ${after.status}.`,
        path,
        tag,
      }),
    );
    return notices;
  }
  const requester = byName(staff, after.requestedBy);
  if (isSupplyOrder(after) && (after.status === "Ordered" || after.status === "Done")) {
    notices.push(
      ...to(requester, {
        title: after.status === "Ordered" ? `Ordered: ${after.title}` : `Your supplies are in: ${after.title}`,
        body: after.status === "Ordered" ? `${actor.name} placed the order.` : `${actor.name} marked it done.`,
        path,
        tag,
      }),
    );
    return notices;
  }
  if (isCalendarRequest(after) && (after.status === "Done" || after.status === "Declined")) {
    notices.push(
      ...to(requester, {
        title: after.status === "Done" ? `On the calendar: ${after.title}` : `Calendar request declined: ${after.title}`,
        body: after.status === "Done"
          ? `${actor.name} put it on the Planning Center calendar.`
          : `Ask ${actor.name} for the reason.`,
        path,
        tag,
      }),
    );
    return notices;
  }
  if (isMaintenanceRequest(after) && ["In progress", "Done", "Declined"].includes(after.status)) {
    notices.push(
      ...to(requester, {
        title:
          after.status === "In progress"
            ? `Being worked on: ${after.title}`
            : after.status === "Done"
              ? `Fixed: ${after.title}`
              : `Maintenance request declined: ${after.title}`,
        body:
          after.status === "In progress"
            ? `${actor.name} is working on it.`
            : after.status === "Done"
              ? `${actor.name} marked it done.`
              : `Ask ${actor.name} for the reason.`,
        path,
        tag,
      }),
    );
    return notices;
  }
  if (isSocialRequest(after) && ["In progress", "Done", "Declined"].includes(after.status)) {
    notices.push(
      ...to(requester, {
        title:
          after.status === "In progress"
            ? `Being written: ${after.title}`
            : after.status === "Done"
              ? `Posted: ${after.title}`
              : `Social media request declined: ${after.title}`,
        body:
          after.status === "In progress"
            ? `${actor.name} is working on the post.`
            : after.status === "Done"
              ? `${actor.name} marked it posted.`
              : `Ask ${actor.name} for the reason.`,
        path,
        tag,
      }),
    );
    return notices;
  }
  if (after.status === "Ready for review") {
    notices.push(
      ...to(requester, {
        title: `Ready for your review: ${after.title}`,
        body: "Open the draft, then approve it or ask for changes.",
        path,
        tag,
      }),
    );
  } else if (after.status === "Declined") {
    notices.push(
      ...to(requester, {
        title: `Request declined: ${after.title}`,
        body: "Ask the person handling it for the reason.",
        path,
        tag,
      }),
    );
  } else {
    notices.push(...to(requester, { title: `Request update: ${after.title}`, body: `Status is now ${after.status}.`, path, tag }));
  }
  return notices;
}

function graphicsNotices(event: Extract<HubEvent, { type: "graphics.updated" }>, actor: StaffMember, staff: StaffMember[]): Notice[] {
  const { before, after } = event;
  const path = `/requests/graphics/${after.id}`;
  const tag = `graphics-${after.id}`;
  const notices: Notice[] = [];
  if (after.assignedTo && !namesMatch(after.assignedTo, before.assignedTo)) {
    notices.push(
      ...to(byName(staff, after.assignedTo), {
        title: `Graphics request assigned to you: ${after.event}`,
        body: `From ${after.requestedBy} (${after.ministry}). Needed${by(after.neededBy)}.`,
        path,
        tag,
      }),
    );
  }
  const ownEmail = after.status === "Ready for review" || after.status === "Changes requested" || after.status === "Approved";
  if (after.status !== before.status && !ownEmail && !namesMatch(actor.name, after.requestedBy)) {
    notices.push(
      ...to(byName(staff, after.requestedBy), {
        title: `Graphics update: ${after.event}`,
        body: `Status is now ${after.status}.`,
        path,
        tag,
      }),
    );
  }
  return notices;
}

function draftNotices(event: HubEvent, actor: StaffMember, staff: StaffMember[]): Notice[] {
  switch (event.type) {
    case "request.created": {
      const row = event.request;
      if (isMaintenanceRequest(row)) {
        return to(handlers(staff, row.assignedTo), {
          title: `Maintenance: ${row.title}`,
          body: `From ${row.requestedBy}. ${shorten(maintenanceSummary(row.details), 180)}`,
          path: `/requests/${row.id}`,
          tag: `request-${row.id}`,
        });
      }
      if (isSocialRequest(row)) {
        return to(handlers(staff, row.assignedTo), {
          title: `Social media request: ${row.title}`,
          body: `From ${row.requestedBy}. ${shorten(socialSummary(row.details), 180)}`,
          path: `/requests/${row.id}`,
          tag: `request-${row.id}`,
        });
      }
      if (isCalendarRequest(row)) {
        return to(handlers(staff, row.assignedTo), {
          title: `Calendar request: ${row.title}`,
          body: `From ${row.requestedBy}. ${shorten(calendarSummary(row.details), 180)}`,
          path: `/requests/${row.id}`,
          tag: `request-${row.id}`,
        });
      }
      if (isSupplyOrder(row)) {
        return to(handlers(staff, row.assignedTo), {
          title: `Office supply order: ${row.title}`,
          body: `${row.requestedBy} needs it${by(row.neededBy)}. ${shorten(row.details, 160)}`,
          path: `/requests/${row.id}`,
          tag: `request-${row.id}`,
        });
      }
      return to(handlers(staff, row.assignedTo), {
        title: `New request: ${row.title}`,
        body: `${row.requestedBy} needs ${row.needed}${by(row.neededBy)}.`,
        path: `/requests/${row.id}`,
        tag: `request-${row.id}`,
      });
    }
    case "request.updated":
      return requestNotices(event, actor, staff);
    case "file.added":
      // The person who asked and whoever has it hear about it (not the person who added it).
      return to([...byName(staff, event.requestedBy), ...handlers(staff, event.assignedTo)], {
        title: `File added: ${event.title}`,
        body: `${actor.name} added a file. Open the request to see it or download it.`,
        path: event.path,
        tag: `file-${event.path}`,
      });
    case "graphics.created": {
      const row = event.request;
      return to(handlers(staff, row.assignedTo), {
        title: `New graphics request: ${row.event}`,
        body: `${row.requestedBy} (${row.ministry}) needs ${row.needed} for ${row.platforms}${by(row.neededBy)}.`,
        path: `/requests/graphics/${row.id}`,
        tag: `graphics-${row.id}`,
      });
    }
    case "graphics.updated":
      return graphicsNotices(event, actor, staff);
    case "away.created": {
      const row = event.away;
      const deciders = staff.filter((person) => person.active && decidesAway(person, row, event.approver ?? ""));
      return to(deciders, {
        title: `Time away request: ${row.requestedBy}`,
        body: `${row.kind}, ${dates(row.start, row.end, row.halfDay)}.${row.coverage ? ` Coverage: ${row.coverage}.` : ""}`,
        path: `/requests/away/${row.id}`,
        tag: `away-${row.id}`,
      });
    }
    case "away.noted": {
      const row = event.away;
      return to(byName(staff, row.requestedBy), {
        title: `Note on your time away from ${event.from}`,
        body: `${shorten(row.approverNote ?? "", 160)} Open it to make changes and send it again.`,
        path: `/requests/away/${row.id}`,
        tag: `away-${row.id}`,
      });
    }
    case "away.resent": {
      const row = event.away;
      const deciders = staff.filter((person) => person.active && decidesAway(person, row, event.approver ?? ""));
      return to(deciders, {
        title: `Time away updated: ${row.requestedBy}`,
        body: `Sent back for approval. ${row.kind}, ${dates(row.start, row.end, row.halfDay)}.`,
        path: `/requests/away/${row.id}`,
        tag: `away-${row.id}`,
      });
    }
    case "away.decided": {
      const row = event.away;
      return to(byName(staff, row.requestedBy), {
        title: `Time away ${row.status === "Approved" ? "approved" : "denied"}`,
        body: `${row.kind}, ${dates(row.start, row.end, row.halfDay)}.`,
        path: `/requests/away/${row.id}`,
        tag: `away-${row.id}`,
      });
    }
    case "meeting.moved": {
      // Everyone on staff hears when the meeting moves, except the person who moved it.
      return to(staff.filter((person) => person.active), {
        title: `${event.meeting.title || "Staff meeting"} moved`,
        body: `It's now ${meetingWhen(event.meeting)}.`,
        path: `/meetings/${event.meeting.id}`,
        tag: `meeting-${event.meeting.id}`,
      });
    }
    case "task.assigned": {
      const item = event.item;
      return to(byName(staff, item.owner), {
        title: "New action item for you",
        body: `${shorten(item.action, 160)}${item.due ? ` · due ${formatFriendly(item.due)}` : ""}`,
        path: "/action-items",
        tag: `task-${item.id}`,
      });
    }
    case "pin.posted": {
      const pin = event.pin;
      const urgent = pin.priority === "Urgent";
      return to(active(staff), {
        title: `${urgent ? "Urgent: " : ""}${pin.title}`,
        body: shorten(pin.message, 180),
        path: "/",
        tag: `pin-${pin.id}`,
        urgent,
      });
    }
    case "event.created": {
      const plan = event.plan;
      return to([...admins(staff), ...byName(staff, plan.lead)], {
        title: `Event plan: ${plan.name}`,
        body: `${plan.requestedBy} submitted ${plan.name} (${plan.scope}) for ${eventWhen(plan)}. The Executive Pastor reviews it.`,
        path: `/requests/events/${plan.id}`,
        tag: `event-${plan.id}`,
      });
    }
    case "event.updated": {
      const plan = event.after;
      if (plan.status === event.before.status) return [];
      const title =
        plan.status === "Canceled"
          ? `Event canceled: ${plan.name}`
          : plan.status === "Approved / Booking"
            ? `Event approved: ${plan.name}`
            : plan.status === "On Calendar / Preparing"
              ? `Event on the calendar: ${plan.name}`
              : plan.status === "Wrap-Up / Done"
                ? `Event wrap-up: ${plan.name}`
                : `Event plan needs approval: ${plan.name}`;
      const body =
        plan.status === "Canceled"
          ? `${actor.name} marked ${plan.name} canceled. The Administrative Director tells everyone who signed up.`
          : plan.status === "Wrap-Up / Done"
            ? `${eventWhen(plan)}. Thank the team within 48 hours, turn card receipts in within 7 days, and save the recap in Drive.`
            : `${actor.name} moved ${plan.name} to ${plan.status}. ${eventWhen(plan)}.`;
      return to([...admins(staff), ...byName(staff, plan.lead)], {
        title,
        body,
        path: `/requests/events/${plan.id}`,
        tag: `event-${plan.id}`,
      });
    }
  }
}

/**
 * Who hears about an event, and what they read. The person who did the
 * thing never gets an alert about it, and nobody gets the same alert twice.
 */
export function noticesFor(event: HubEvent, actor: StaffMember, staff: StaffMember[]): Notice[] {
  const self = normalizeEmail(actor.email);
  const seen = new Set<string>();
  return draftNotices(event, actor, staff).filter((notice) => {
    if (!notice.email || notice.email === self || seen.has(notice.email)) return false;
    seen.add(notice.email);
    return true;
  });
}
