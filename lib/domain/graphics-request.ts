import type { GraphicsRequest, StaffMember } from "@/lib/data/types";
import { isAdmin } from "@/lib/domain/access";
import { chicagoParts, formatFriendly, toSheetDate } from "@/lib/domain/dates";
import { HubError } from "@/lib/hub-error";
import { namesMatch, normalizeEmail } from "@/lib/domain/people";
import { GRAPHICS_FINAL_FOLDER_ID } from "@/lib/graphics/folders";

/** Where a graphics request can be used. Older rows may still say Facebook, Slides, and so on. */
export const GRAPHICS_PLACEMENTS = [
  "The Weekly",
  "Instagram/Facebook feed",
  "Story",
  "Sunday slides",
  "Website",
  "Print",
] as const;

/** Finalized Packages, where approved graphics are copied. Sample mode links here without calling Drive. */
export const GRAPHICS_DRIVE_FOLDER = `https://drive.google.com/drive/folders/${GRAPHICS_FINAL_FOLDER_ID}`;

export type GraphicsFormInput = {
  name: string;
  email: string;
  ministry: string;
  event: string;
  purpose: string;
  eventDate: string;
  eventTime: string;
  location: string;
  placements: string[];
  wording: string;
  neededBy: string;
  links: string;
  notes: string;
};

export type GraphicsDraft = {
  name: string;
  email: string;
  ministry: string;
  event: string;
  purpose: string;
  eventDate: string;
  eventTime: string;
  location: string;
  placements: string;
  wording: string;
  neededBy: string;
  links: string;
  notes: string;
  file?: string;
  subject: string;
  text: string;
};

function limit(value: string, max: number, label: string): string {
  const trimmed = value.trim();
  if (trimmed.length > max) throw new HubError(`Keep ${label} under ${max} characters.`);
  return trimmed;
}

function line(label: string, value: string): string {
  return `${label}: ${value.trim() || "—"}`;
}

/** Comms is the Graphics Owner plus anyone with the Admin role. That person is already who new requests are assigned to, so there is no second list to keep in sync. */
export function canHandleGraphics(actor: StaffMember, request: Pick<GraphicsRequest, "assignedTo">, ownerName: string): boolean {
  if (!actor.active) return false;
  if (isAdmin(actor)) return true;
  if (ownerName && namesMatch(actor.name, ownerName)) return true;
  return Boolean(request.assignedTo && namesMatch(actor.name, request.assignedTo));
}

/** The requester, or an address listed in APPROVER_OVERRIDE_EMAILS. Names are not hard-coded. */
export function approverOverrideEmails(env: Record<string, string | undefined> = process.env): string[] {
  return (env.APPROVER_OVERRIDE_EMAILS ?? "").split(/[,;\s]+/).map((email) => normalizeEmail(email)).filter(Boolean);
}

export function canDecideGraphics(actor: StaffMember, request: Pick<GraphicsRequest, "requestedBy" | "requesterEmail">, overrides = approverOverrideEmails()): boolean {
  if (!actor.active) return false;
  if (overrides.includes(normalizeEmail(actor.email))) return true;
  if (request.requesterEmail && normalizeEmail(request.requesterEmail) === normalizeEmail(actor.email)) return true;
  return namesMatch(actor.name, request.requestedBy);
}

export function graphicsReviewSubject(event: string): string {
  return `Graphics ready for review: ${event}`;
}

export function graphicsChangesSubject(event: string): string {
  return `Graphics changes requested: ${event}`;
}

export function graphicsFinalSubject(event: string): string {
  return `Final graphics: ${event}`;
}

export function monthFolderName(now = new Date()): string {
  const { year, month } = chicagoParts(now);
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function reviewEmailText(input: { event: string; version: number; fileNames: string[]; hasImage: boolean; url: string }): string {
  const files = input.fileNames.filter(Boolean).join(", ") || "draft";
  return [
    `A new draft of ${input.event} is ready for review (version ${input.version}: ${files}).`,
    input.hasImage
      ? "The latest image is attached to this email. It is not a public link."
      : "Open the request in the Staff Hub to see the file. It is not a public link.",
    "",
    "These links only open the request. They do not approve anything by themselves. You have to be signed in.",
    "",
    `Open the request: ${input.url}`,
    `Ask for changes: ${input.url}#changes`,
  ].join("\n");
}

export function changesEmailText(input: { event: string; name: string; note: string }): string {
  return [`${input.name} asked for changes on ${input.event}.`, "", "Note:", input.note.trim()].join("\n");
}

export function finalEmailText(input: { event: string; month: string; link: string }): string {
  return [`The approved files for ${input.event} are in Finalized Packages, in ${input.month}.`, "", input.link].join("\n");
}

/** Subject for the email to the communications inbox. Some graphics have no set date. */
export function graphicsRequestSubject(event: string, neededBy: string): string {
  return `Graphics Request: ${event} (${neededBy.trim() ? `needed by ${formatFriendly(neededBy)}` : "no set date"})`;
}

export function graphicsRequestText(draft: Omit<GraphicsDraft, "subject" | "text">): string {
  return [
    "Graphics request",
    "",
    line("Name", draft.name),
    line("Email", draft.email),
    line("Ministry", draft.ministry),
    line("Event", draft.event),
    line("What it's for", draft.purpose),
    line("Event date", draft.eventDate ? formatFriendly(draft.eventDate) : ""),
    line("Event time", draft.eventTime),
    line("Location", draft.location),
    line("Where it will be used", draft.placements),
    line("Needed by", draft.neededBy ? formatFriendly(draft.neededBy) : "No set date"),
    "",
    "Exact wording:",
    draft.wording.trim() || "—",
    "",
    "Reference links:",
    draft.links.trim() || "—",
    "",
    "Files:",
    draft.file?.trim() || "—",
    "",
    "Notes:",
    draft.notes.trim() || "—",
  ].join("\n");
}

/** Checks the graphics form and returns the saved fields plus the email subject and body. */
export function graphicsRequestDraft(input: GraphicsFormInput): GraphicsDraft {
  const name = limit(input.name, 120, "Your name");
  if (!name) throw new HubError("Add your name.");
  const email = limit(input.email, 200, "Your email").toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HubError("Add a real email address.");
  const event = limit(input.event, 160, "The event");
  if (!event) throw new HubError("Name the event.");
  const purpose = limit(input.purpose, 200, "What it's for");
  if (!purpose) throw new HubError("Say what it's for.");
  // "No specific date" on the form leaves this blank, and that's allowed.
  const neededBy = input.neededBy.trim();
  const placements = GRAPHICS_PLACEMENTS.filter((item) => input.placements.includes(item));
  if (placements.length === 0) throw new HubError("Choose at least one place it will be used.");
  const wording = limit(input.wording, 4000, "The wording");
  const draft = {
    name,
    email,
    ministry: limit(input.ministry, 120, "The ministry"),
    event,
    purpose,
    eventDate: input.eventDate.trim() ? toSheetDate(input.eventDate) : "",
    eventTime: limit(input.eventTime, 40, "The time"),
    location: limit(input.location, 160, "The location"),
    placements: placements.join(", "),
    wording,
    neededBy: neededBy ? toSheetDate(neededBy) : "",
    links: limit(input.links, 2000, "The links"),
    notes: limit(input.notes, 2000, "Notes"),
    file: "",
  };
  return { ...draft, subject: graphicsRequestSubject(draft.event, draft.neededBy), text: graphicsRequestText(draft) };
}

/** The email for a request that has already been saved, including any file link. */
export function graphicsEmailForRequest(row: {
  requestedBy: string;
  requesterEmail?: string;
  ministry: string;
  event: string;
  needed: string;
  eventDate: string;
  eventTime?: string;
  location?: string;
  platforms: string;
  description: string;
  neededBy: string;
  links: string;
  notes?: string;
  file?: string;
}): { subject: string; text: string; replyTo: string } {
  const fields = {
    name: row.requestedBy,
    email: row.requesterEmail ?? "",
    ministry: row.ministry,
    event: row.event,
    purpose: row.needed,
    eventDate: row.eventDate,
    eventTime: row.eventTime ?? "",
    location: row.location ?? "",
    placements: row.platforms,
    wording: row.description,
    neededBy: row.neededBy,
    links: row.links,
    notes: row.notes ?? "",
    file: row.file ?? "",
  };
  return {
    subject: graphicsRequestSubject(fields.event, fields.neededBy),
    text: graphicsRequestText(fields),
    replyTo: fields.email,
  };
}

/** Older rows say New. The desk and the review steps treat that as Received. */
export function graphicsStatusLabel(status: string): string {
  if (!status.trim() || status === "New") return "Received";
  return status;
}

export function graphicsStamp(now = new Date()): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(now);
}

export function formatFinalLink(input: { month: string; url: string; sample: boolean }): string {
  return `${input.month} ${input.url}${input.sample ? " sample" : ""}`;
}

export function parseFinalLink(value: string): { month: string; url: string; sample: boolean } {
  const match = /^(\d{4}-\d{2}) (https:\/\/\S+?)( sample)?$/.exec(value.trim());
  if (!match) return { month: "", url: value.trim(), sample: false };
  return { month: match[1], url: match[2], sample: Boolean(match[3]) };
}

export function looksLikeImage(name: string): boolean {
  return /\.(png|jpe?g|webp|gif)$/i.test(name);
}

function phase(status: string): string {
  return graphicsStatusLabel(status);
}

/** Comms moves a received request, or one that came back with notes, into In progress. */
export function assertGraphicsProgress(status: string): void {
  const current = phase(status);
  if (current === "In progress") throw new HubError("This request is already in progress.");
  if (current !== "Received" && current !== "Changes requested") {
    throw new HubError("Mark it in progress from Received, or after changes were requested.");
  }
}

/** A draft can be uploaded while comms is working, including after changes were requested. */
export function assertGraphicsUpload(status: string): void {
  const current = phase(status);
  if (current !== "In progress" && current !== "Changes requested") {
    throw new HubError("Mark the request in progress before uploading a draft.");
  }
}

/**
 * Ready for review needs a draft that has not already been sent.
 * After changes, the version number has to be higher than the one they reviewed.
 */
export function assertGraphicsReady(status: string, versions: number[], reviewVersion: number): void {
  const current = phase(status);
  if (current !== "In progress" && current !== "Changes requested") {
    throw new HubError("Send a draft for review while it is in progress, or after you upload a new version.");
  }
  const latest = versions.length ? Math.max(...versions) : 0;
  if (latest < 1 || latest <= reviewVersion) {
    throw new HubError(reviewVersion > 0 ? "Upload a new version before sending it back for review." : "Upload a draft before marking it ready for review.");
  }
}

export function assertGraphicsDecision(status: string): void {
  if (phase(status) !== "Ready for review") throw new HubError("This request is not waiting for a review.");
}

export function assertChangeNote(note: string): string {
  const trimmed = note.trim();
  if (!trimmed) throw new HubError("Add a note about what needs to change.");
  if (trimmed.length > 2000) throw new HubError("Keep the note under 2000 characters.");
  return trimmed;
}
