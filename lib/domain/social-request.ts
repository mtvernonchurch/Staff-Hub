import { addUtcDays, formatFriendly, parseSheetDate, toSheetDate } from "@/lib/domain/dates";
import { HubError } from "@/lib/hub-error";

/**
 * Social media requests: a post on the church's Facebook or Instagram.
 * They go to the Social Media Owner in Hub Settings, who writes and posts it.
 * A graphic that still needs making is its own Graphics request.
 */
export const SOCIAL_PLATFORMS = ["Facebook", "Instagram", "Instagram story"] as const;

export type SocialRequestInput = {
  title: string;
  ministry: string;
  platforms: string[];
  /** yyyy-mm-dd from a date input, or blank for no specific date. */
  postOn: string;
  copy: string;
  link: string;
};

export type SocialRequestDraft = { title: string; neededBy: string; details: string; link: string };

function clip(value: string, max: number, label: string): string {
  const trimmed = value.trim();
  if (trimmed.length > max) throw new HubError(`Keep ${label} under ${max.toLocaleString("en-US")} characters.`);
  return trimmed;
}

/** Checks a social media request and writes it up the way the person posting reads it. */
export function socialRequestDraft(input: SocialRequestInput, today: Date): SocialRequestDraft {
  const title = clip(input.title, 200, "the title");
  if (!title) throw new HubError("What is the post about?");
  const platforms = SOCIAL_PLATFORMS.filter((platform) => input.platforms.includes(platform));
  if (platforms.length === 0) throw new HubError("Choose where it should be posted.");
  const copy = clip(input.copy, 2000, "what it should say");
  if (!copy) throw new HubError("Add what the post should say, or the facts to include.");

  let neededBy = "";
  if (input.postOn.trim()) {
    neededBy = toSheetDate(input.postOn);
    const day = parseSheetDate(neededBy);
    if (!day) throw new HubError("Pick the day to post it, or check No specific date.");
    if (day.getTime() < today.getTime()) throw new HubError("That date has already passed.");
    if (day.getTime() > addUtcDays(today, 365).getTime()) throw new HubError("Pick a date within the next year.");
  }

  const ministry = clip(input.ministry, 120, "the ministry");
  const lines = [
    ministry ? `Ministry: ${ministry}` : "",
    `Post on: ${neededBy ? formatFriendly(neededBy) : "No specific date"}`,
    `Where: ${platforms.join(", ")}`,
    `What to say: ${copy}`,
  ];
  return { title, neededBy, details: lines.filter(Boolean).join("\n"), link: input.link.trim() };
}

/** "Facebook, Instagram, post on Mon, Dec 14", for an alert. */
export function socialSummary(details: string): string {
  const fields = new Map<string, string>();
  for (const line of details.split("\n")) {
    const at = line.indexOf(":");
    if (at > 0) fields.set(line.slice(0, at).trim(), line.slice(at + 1).trim());
  }
  const where = fields.get("Where") ?? "";
  const when = fields.get("Post on") ?? "";
  const timing = when && when !== "No specific date" ? `post on ${when}` : "no set date";
  return [where, timing].filter(Boolean).join(", ");
}
