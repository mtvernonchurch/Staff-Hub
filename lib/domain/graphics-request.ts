import { formatFriendly, toSheetDate } from "@/lib/domain/dates";
import { HubError } from "@/lib/hub-error";

/** Where a graphics request can be used. Older rows may still say Facebook, Slides, and so on. */
export const GRAPHICS_PLACEMENTS = [
  "The Weekly",
  "Instagram/Facebook feed",
  "Story",
  "Sunday slides",
  "Website",
  "Print",
] as const;

export const GRAPHICS_DRIVE_FOLDER = "https://drive.google.com/drive/folders/1tA05e32_wsldiFaIb-ebhDCI_sufZuH6";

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
