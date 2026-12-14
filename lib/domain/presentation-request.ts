import type { PresentationRequest, StaffMember } from "@/lib/data/types";
import { isAdmin } from "@/lib/domain/access";
import { formatFriendly, formatUsDate, parseSheetDate } from "@/lib/domain/dates";
import { graphicId } from "@/lib/domain/graphics";
import { safeHttps } from "@/lib/domain/links";
import { namesMatch, normalizeEmail } from "@/lib/domain/people";
import { HubError } from "@/lib/hub-error";

/**
 * Public presentation requests from an outside group.
 *
 * Policy (02 Communications Guide): Pastoral Leadership decides whether an
 * outside group presents on a Sunday, including stage time. The group asks
 * in writing at least 4 weeks ahead. A date inside that window warns the
 * sender and is still accepted.
 *
 * Spam checks, kept simple and local (no third-party account):
 * - A honeypot field named "fax_number" must be empty. Real people never see it.
 * - The form must have been open at least a few seconds, and not more than a day.
 * - Five spam hits or successful sends per IP address per hour. Ordinary
 *   validation mistakes do not count, so someone fixing the form is not locked out.
 *   The count lives in memory on one server instance. It is a basic brake, not a
 *   perfect limit across every instance.
 * The hub never emails the outside group. A person follows up from their own account.
 */

export const PRESENT_PATH = "/present";
export const PRESENT_THANKS_PATH = "/present/thanks";
export const PRESENT_SUBMIT_PATH = "/api/present";
export const PRESENT_BOARD_PATH = "/requests/presentations";

/** Same Hub Settings key as other request graphics. Not the drafts folder. */
export const PRESENTATION_FOLDER_SETTING = "Graphics Folder";

/** Email that hears about a new request. An env var is the fallback when this cell is blank. */
export const PRESENTATION_NOTIFY_SETTING = "Presentation Notify Email";

/** Extra people who may open the board, by staff name or email, separated by commas. */
export const PRESENTATION_REVIEWERS_SETTING = "Presentation Reviewers";

export const PRESENTATION_LEAD_DAYS = 28;
export const PRESENTATION_MAX_MINUTES = 30;
export const PRESENTATION_MAX_FILE_BYTES = 4 * 1024 * 1024;
export const PRESENTATION_MAX_TOTAL_BYTES = 4 * 1024 * 1024;

export const PRESENTATION_MIN_FILL_MS = 3_000;
export const PRESENTATION_MAX_AGE_MS = 24 * 60 * 60 * 1000;
export const PRESENTATION_CLOCK_SKEW_MS = 60_000;
export const PRESENTATION_RATE_MAX = 5;
export const PRESENTATION_RATE_WINDOW_MS = 60 * 60 * 1000;

export const LEAD_TIME_WARNING =
  "This Sunday is under 4 weeks away. Pastoral Leadership asks outside groups to write at least 4 weeks ahead. You can still send this request. A person from Mt Vernon will follow up, and sending the form does not approve anything.";

export const SPAM_MESSAGE = "That submission didn't go through. Please wait a moment and send the form again.";
export const RATE_MESSAGE = "Too many requests from this network. Please wait about an hour and try again.";

export const PRESENTATION_FILE_HELP =
  "Logo and graphics: PNG, JPG, WebP, or GIF. Slides: PNG, JPG, WebP, PDF, PPT, or PPTX, sized 1920×1080. Video: MP4, WebM, or MOV. Each file, and all files together, up to 4 MB. For a larger video, paste an https link instead of uploading the file.";

export const PRESENTATION_PRIVACY_NOTE =
  "Do not include children's names, photos of kids without a release, or sensitive personal details.";

export const PRESENTATION_RELATIONSHIPS = ["Mission partner", "Ministry partner", "Other"] as const;
export type PresentationRelationship = (typeof PRESENTATION_RELATIONSHIPS)[number];

export const PRESENTATION_SERVICES = ["9:00 a.m.", "11:00 a.m.", "Both"] as const;
export type PresentationService = (typeof PRESENTATION_SERVICES)[number];

export const PRESENTATION_ASKS = ["Stage time", "Slide only", "Video", "Lobby table"] as const;
export type PresentationAsk = (typeof PRESENTATION_ASKS)[number];

export const PRESENTATION_NEEDS = ["Mic", "Screen", "Table", "AV", "Other"] as const;
export type PresentationNeed = (typeof PRESENTATION_NEEDS)[number];

export const PRESENTATION_STAGES = ["Submitted", "Approved", "Declined", "Scheduled"] as const;
export type PresentationStage = (typeof PRESENTATION_STAGES)[number];

/** Board order. Declined sits last so the open work stays at the top. */
export const PRESENTATION_BOARD_STAGES: readonly PresentationStage[] = ["Submitted", "Approved", "Scheduled", "Declined"];

export const PRESENTATION_STAGE_NOTES: Record<PresentationStage, string> = {
  Submitted: "Pastoral Leadership has not decided yet.",
  Approved: "Approved for a Sunday. The date and the minutes are filled in below.",
  Scheduled: "It is on a Sunday plan. A person follows up with the group. The hub does not email them.",
  Declined: "Pastoral Leadership declined this request. The hub does not email the group.",
};

export const PRESENTATION_FILE_SLOTS = ["logo", "graphic", "slides", "video"] as const;
export type PresentationFileSlot = (typeof PRESENTATION_FILE_SLOTS)[number];

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const SLIDE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
];
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

const SLOT_SPEC: Record<PresentationFileSlot, { types: string[]; extensions: string[]; wrong: string }> = {
  logo: {
    types: IMAGE_TYPES,
    extensions: ["png", "jpg", "jpeg", "webp", "gif"],
    wrong: "The logo needs to be a PNG, JPG, WebP, or GIF.",
  },
  graphic: {
    types: IMAGE_TYPES,
    extensions: ["png", "jpg", "jpeg", "webp", "gif"],
    wrong: "The graphic needs to be a PNG, JPG, WebP, or GIF.",
  },
  slides: {
    types: SLIDE_TYPES,
    extensions: ["png", "jpg", "jpeg", "webp", "pdf", "ppt", "pptx"],
    wrong: "Slides need to be a PNG, JPG, WebP, PDF, PPT, or PPTX (1920×1080).",
  },
  video: {
    types: VIDEO_TYPES,
    extensions: ["mp4", "webm", "mov"],
    wrong: "The video needs to be an MP4, WebM, or MOV under 4 MB, or paste a link for a larger file.",
  },
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type PresentationFormInput = {
  organization: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  relationship: string;
  relationshipOther: string;
  sundays: string[];
  backupDate: string;
  service: string;
  asks: string[];
  stageMinutes: string;
  speaker: string;
  summary: string;
  nextStep: string;
  needs: string[];
  needsOther: string;
  videoLink: string;
  privacy: boolean;
};

export type PresentationDraft = Omit<
  PresentationRequest,
  "id" | "files" | "status" | "approvedDate" | "approvedMinutes" | "notes" | "created" | "updated"
>;

export type PresentationUpload = {
  slot: PresentationFileSlot;
  name: string;
  type: string;
  size: number;
};

export type SpamVerdict = { ok: true } | { ok: false; code: "spam" | "rate"; message: string };

export type PresentationRateLimit = {
  count(ip: string, now: number): number;
  add(ip: string, now: number): void;
};

export function createPresentationRateLimit(): PresentationRateLimit {
  const hits = new Map<string, number[]>();
  return {
    count(ip, now) {
      const recent = (hits.get(ip) ?? []).filter((at) => now - at < PRESENTATION_RATE_WINDOW_MS);
      hits.set(ip, recent);
      return recent.length;
    },
    add(ip, now) {
      const recent = (hits.get(ip) ?? []).filter((at) => now - at < PRESENTATION_RATE_WINDOW_MS);
      recent.push(now);
      hits.set(ip, recent);
    },
  };
}

/** Shared by the public submit route. Tests use their own limiter. */
export const presentationRateLimit = createPresentationRateLimit();

export function isPresentationStage(value: string): value is PresentationStage {
  return (PRESENTATION_STAGES as readonly string[]).includes(value);
}

/**
 * A non-blocking note when the earliest upcoming requested Sunday is inside
 * 4 weeks. A Sunday exactly 28 days out is on time. Past dates are ignored
 * here; the form rejects them on its own.
 */
export function presentationLeadTimeNotice(dates: string[], today: Date | string): string | null {
  const todayDate = today instanceof Date ? today : parseSheetDate(today);
  if (!todayDate) return null;
  const distances = dates
    .map((value) => parseSheetDate(value))
    .filter((day): day is Date => Boolean(day))
    .map((day) => Math.round((day.getTime() - todayDate.getTime()) / 86_400_000))
    .filter((days) => days >= 0);
  if (distances.length === 0 || Math.min(...distances) >= PRESENTATION_LEAD_DAYS) return null;
  return LEAD_TIME_WARNING;
}

/** A short hint under a date field while the form is being filled in. */
export function sundayHint(value: string, today: string): string | null {
  if (!value.trim()) return null;
  const day = parseSheetDate(value);
  if (!day) return "Use a real date.";
  if (day.getUTCDay() !== 0) return "Pick a Sunday.";
  const todayDate = parseSheetDate(today);
  if (todayDate && day.getTime() < todayDate.getTime()) return "That Sunday has already passed.";
  return null;
}

/** Stamped when the public form is rendered. The submit must be a few seconds later. */
export function formOpenedAt(now = Date.now()): string {
  return String(now);
}

export function spamVerdict(input: { honeypot: string; openedAt: string; now: number; recentCount: number }): SpamVerdict {
  if (input.recentCount >= PRESENTATION_RATE_MAX) return { ok: false, code: "rate", message: RATE_MESSAGE };
  if (input.honeypot.trim()) return { ok: false, code: "spam", message: SPAM_MESSAGE };
  const opened = Number(input.openedAt.trim());
  if (!Number.isFinite(opened) || !/^\d+$/.test(input.openedAt.trim())) return { ok: false, code: "spam", message: SPAM_MESSAGE };
  const elapsed = input.now - opened;
  if (elapsed < PRESENTATION_MIN_FILL_MS || elapsed > PRESENTATION_MAX_AGE_MS || opened - input.now > PRESENTATION_CLOCK_SKEW_MS) {
    return { ok: false, code: "spam", message: SPAM_MESSAGE };
  }
  return { ok: true };
}

export function checkPresentationFiles(files: PresentationUpload[]): void {
  let total = 0;
  const seen = new Set<string>();
  for (const file of files) {
    if (seen.has(file.slot)) throw new HubError("Send one file for each kind.");
    seen.add(file.slot);
    if (!SLOT_SPEC[file.slot]) throw new HubError("That file doesn't belong on this form.");
    if (file.size <= 0) throw new HubError("That file is empty.");
    if (file.size > PRESENTATION_MAX_FILE_BYTES) {
      throw new HubError(
        file.slot === "video"
          ? "That video is over 4 MB. Paste a link to it instead of uploading the file."
          : "That file is over 4 MB. Save a smaller copy, or paste a link for a large video.",
      );
    }
    if (total + file.size > PRESENTATION_MAX_TOTAL_BYTES) {
      throw new HubError("Those files together are over 4 MB. Upload fewer or smaller files, or paste a link for a large video.");
    }
    if (!fileAccepted(file)) throw new HubError(SLOT_SPEC[file.slot].wrong);
    total += file.size;
  }
}

function fileAccepted(file: PresentationUpload): boolean {
  const spec = SLOT_SPEC[file.slot];
  if (spec.types.includes(file.type)) return true;
  const extension = file.name.toLowerCase().split(".").pop() ?? "";
  if (!extension || extension === file.name.toLowerCase() || !spec.extensions.includes(extension)) return false;
  return file.type === "" || file.type === "application/octet-stream";
}

export function presentationDraft(input: PresentationFormInput, today: Date): PresentationDraft {
  if (!input.privacy) {
    throw new HubError("Confirm that this request has no children's names, no photos of kids without a release, and no sensitive personal details.");
  }
  const organization = required(input.organization, 120, "the organization name", "Enter the organization's name.");
  const contactName = required(input.contactName, 120, "the contact name", "Enter a contact name.");
  const contactEmail = normalizeEmail(required(input.contactEmail, 120, "the email", "Enter an email address."));
  if (!EMAIL.test(contactEmail)) throw new HubError("That email address doesn't look complete.");
  const contactPhone = required(input.contactPhone, 40, "the phone number", "Enter a phone number.");
  const digits = contactPhone.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) throw new HubError("Enter a phone number we can call.");
  if (!(PRESENTATION_RELATIONSHIPS as readonly string[]).includes(input.relationship)) {
    throw new HubError("Choose how your group is connected to Mt Vernon.");
  }
  const relationshipOther =
    input.relationship === "Other"
      ? required(input.relationshipOther, 160, "the relationship", "Say how your group is connected to Mt Vernon.")
      : "";
  const sundays = uniqueSundays(input.sundays, today);
  const backupDate = requireSunday(input.backupDate, "The backup date", today);
  if (sundays.includes(backupDate)) throw new HubError("The backup Sunday needs to be a different date.");
  if (!(PRESENTATION_SERVICES as readonly string[]).includes(input.service)) {
    throw new HubError("Choose the 9:00 a.m. service, the 11:00 a.m. service, or both.");
  }
  const asks = ordered(PRESENTATION_ASKS, input.asks, "Choose what you're asking for: stage time, a slide, a video, or a lobby table.");
  const stageTime = asks.includes("Stage time");
  const stageMinutes = wholeMinutes(input.stageMinutes, stageTime, 1);
  const speaker = optional(input.speaker, 120, "who would speak");
  if (stageTime && !speaker) throw new HubError("Say who would speak if you're asking for stage time.");
  const summary = required(input.summary, 800, "the summary", "Add a short summary of what you would share.");
  if (summary.length < 10) throw new HubError("Add a short summary of what you would share.");
  const nextStep = required(input.nextStep, 280, "the next step", "Add the one next step you would ask of the congregation.");
  const needs = ordered(PRESENTATION_NEEDS, input.needs, "");
  const needsOther = needs.includes("Other")
    ? required(input.needsOther, 160, "the other need", "Say what else you need.")
    : "";
  let videoLink = "";
  const link = input.videoLink.trim();
  if (link) {
    const safe = safeHttps(link);
    if (!safe || safe.length > 500) throw new HubError("The video link needs to start with https://.");
    videoLink = safe;
  }
  return {
    organization,
    contactName,
    contactEmail,
    contactPhone,
    relationship: input.relationship,
    relationshipOther,
    sundays: sundays.join(", "),
    backupDate,
    service: input.service,
    asks: asks.join(", "),
    stageMinutes: stageTime ? stageMinutes : "",
    speaker,
    summary,
    nextStep,
    needs: needs.join(", "),
    needsOther,
    videoLink,
    shortNotice: presentationLeadTimeNotice(sundays, today) !== null,
  };
}

export function presentationDecision(input: {
  status: string;
  approvedDate: string;
  approvedMinutes: string;
  notes: string;
}): { status: PresentationStage; approvedDate: string; approvedMinutes: string; notes: string } {
  if (!isPresentationStage(input.status)) throw new HubError("That is not a presentation stage.");
  const notes = optional(input.notes, 2000, "Notes");
  const decided = input.status === "Approved" || input.status === "Scheduled";
  const approvedDate = sundayOrBlank(input.approvedDate, "The approved date", decided);
  const approvedMinutes = wholeMinutes(input.approvedMinutes, decided, 0);
  return { status: input.status, approvedDate, approvedMinutes, notes };
}

/**
 * Who may open the board and move a card.
 * The Staff tab has no Pastoral Leadership role. Active admins can open it,
 * and so can anyone whose title contains the word Pastor (Executive Pastor
 * and the rest of the pastoral titles). Presentation Reviewers adds people
 * by name or email. It does not take the board away from admins or pastors.
 */
export function canReviewPresentations(actor: StaffMember, reviewersSetting: string): boolean {
  if (!actor.active) return false;
  if (isAdmin(actor)) return true;
  if (/\bpastor\b/i.test(actor.title)) return true;
  return reviewersSetting
    .split(/[,;\n]+/)
    .map((token) => token.trim())
    .filter(Boolean)
    .some((token) => (token.includes("@") ? normalizeEmail(token) === normalizeEmail(actor.email) : namesMatch(actor.name, token)));
}

/** Hub Setting wins when it is an email. Otherwise the env var. A name is ignored. */
export function presentationNotifyAddress(setting: string, env: Record<string, string | undefined>): string {
  const fromSetting = setting.trim();
  if (EMAIL.test(fromSetting)) return normalizeEmail(fromSetting);
  const fromEnv = (env.PRESENTATION_NOTIFY_EMAIL ?? "").trim();
  if (EMAIL.test(fromEnv)) return normalizeEmail(fromEnv);
  return "";
}

export function presentationWhen(row: Pick<PresentationRequest, "sundays" | "backupDate" | "service">): string {
  const days = row.sundays
    .split(",")
    .map((day) => formatFriendly(day.trim()))
    .filter(Boolean);
  const backup = row.backupDate ? `backup ${formatFriendly(row.backupDate)}` : "";
  return [days.join(", "), backup, row.service].filter(Boolean).join(" · ");
}

export function sortPresentations(rows: PresentationRequest[]): PresentationRequest[] {
  return [...rows].sort((a, b) => {
    const aTime = parseSheetDate(a.sundays.split(",")[0] ?? "")?.getTime() ?? 0;
    const bTime = parseSheetDate(b.sundays.split(",")[0] ?? "")?.getTime() ?? 0;
    return aTime - bTime || a.organization.localeCompare(b.organization);
  });
}

export function presentationFileLine(slot: PresentationFileSlot, link: string): string {
  return `${slot} ${link.trim()}`;
}

export function presentationFiles(cell: string): { slot: string; link: string }[] {
  const rows: { slot: string; link: string }[] = [];
  for (const line of cell.split(/\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const labeled = /^(logo|graphic|slides|video)\s+(https:\/\/\S+)$/i.exec(trimmed);
    if (labeled) {
      const link = safeHttps(labeled[2]);
      if (link) rows.push({ slot: labeled[1].toLowerCase(), link });
      continue;
    }
    const link = safeHttps(trimmed);
    if (link && graphicId(link)) rows.push({ slot: "file", link });
  }
  return rows;
}

export const PRESENTATION_FILE_LABELS: Record<string, string> = {
  logo: "Logo",
  graphic: "Graphic",
  slides: "Slides",
  video: "Video",
  file: "File",
};

export function presentationAlertBody(row: PresentationRequest): string {
  const lines = [
    `${row.organization} asked to present during a Sunday service.`,
    presentationWhen(row),
    `Asking for: ${row.asks}${row.stageMinutes ? ` (${row.stageMinutes} minutes)` : ""}.`,
  ];
  if (row.speaker) lines.push(`Who would speak: ${row.speaker}`);
  if (row.shortNotice) lines.push("The requested Sunday is under the 4 weeks Pastoral Leadership asks for.");
  lines.push("", row.summary, `Next step they would ask: ${row.nextStep}`, "");
  lines.push(`Contact: ${row.contactName}, ${row.contactEmail}, ${row.contactPhone}.`);
  lines.push("The hub does not email this group. Follow up from your own account if you reply.");
  return lines.join("\n");
}

function required(value: string, max: number, label: string, empty: string): string {
  const trimmed = value.trim();
  if (!trimmed) throw new HubError(empty);
  if (trimmed.length > max) throw new HubError(`Keep ${label} under ${max.toLocaleString("en-US")} characters.`);
  return trimmed;
}

function optional(value: string, max: number, label: string): string {
  const trimmed = value.trim();
  if (trimmed.length > max) throw new HubError(`Keep ${label} under ${max.toLocaleString("en-US")} characters.`);
  return trimmed;
}

function uniqueSundays(values: string[], today: Date): string[] {
  const filled = values.map((value) => value.trim()).filter(Boolean);
  if (filled.length === 0) throw new HubError("Choose at least one Sunday.");
  if (filled.length > 3) throw new HubError("List up to three Sundays.");
  const sheets = filled.map((value) => requireSunday(value, "Each Sunday", today));
  if (new Set(sheets).size !== sheets.length) throw new HubError("List each Sunday once.");
  return sheets;
}

function requireSunday(value: string, label: string, today: Date): string {
  const sheet = sundayOrBlank(value, label, true);
  const day = parseSheetDate(sheet);
  if (!day || day.getTime() < today.getTime()) throw new HubError(`${label} has already passed.`);
  return sheet;
}

function sundayOrBlank(value: string, label: string, requiredDate: boolean): string {
  const trimmed = value.trim();
  if (!trimmed) {
    if (requiredDate) throw new HubError(`${label} needs a Sunday.`);
    return "";
  }
  const parsed = parseSheetDate(trimmed);
  if (!parsed) throw new HubError(`${label} needs a real date.`);
  if (parsed.getUTCDay() !== 0) throw new HubError("Pick a Sunday.");
  return formatUsDate(parsed);
}

function ordered<T extends string>(allowed: readonly T[], chosen: string[], empty: string): T[] {
  const wanted = new Set(chosen.map((value) => value.trim()).filter(Boolean));
  for (const value of wanted) {
    if (!(allowed as readonly string[]).includes(value)) throw new HubError(empty || "One of those choices isn't on the form.");
  }
  const picked = allowed.filter((value) => wanted.has(value));
  if (picked.length === 0 && empty) throw new HubError(empty);
  return picked;
}

function wholeMinutes(value: string, requiredMinutes: boolean, min: number): string {
  const trimmed = value.trim();
  if (!trimmed) {
    if (requiredMinutes) throw new HubError("Enter the minutes as a whole number.");
    return "";
  }
  if (!/^\d{1,2}$/.test(trimmed)) throw new HubError("Minutes need to be a whole number.");
  const minutes = Number(trimmed);
  if (minutes < min || minutes > PRESENTATION_MAX_MINUTES) {
    throw new HubError(`Minutes need to be between ${min} and ${PRESENTATION_MAX_MINUTES}.`);
  }
  return String(minutes);
}
