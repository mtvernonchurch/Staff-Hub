import { addUtcDays, formatUsDate } from "@/lib/domain/dates";
import { HubError } from "@/lib/hub-error";

/**
 * Maintenance requests: something broken, worn out, or unsafe in the
 * building or on the grounds. They go to the Maintenance Owner in Hub
 * Settings, who can fix it or assign it to someone else on staff.
 */
export const MAINTENANCE_URGENCY = [
  { value: "Today", label: "Today: it's a safety issue, or we can't use the space", days: 0 },
  { value: "This week", label: "This week", days: 7 },
  { value: "No rush", label: "No rush", days: null },
] as const;

export type MaintenanceRequestInput = {
  title: string;
  where: string;
  urgency: string;
  details: string;
  link: string;
};

export type MaintenanceRequestDraft = { title: string; neededBy: string; details: string; link: string };

function clip(value: string, max: number, label: string): string {
  const trimmed = value.replace(/\s+$/g, "").trim();
  if (trimmed.length > max) throw new HubError(`Keep ${label} under ${max.toLocaleString("en-US")} characters.`);
  return trimmed;
}

/** Checks a maintenance request and writes it up for whoever handles it. */
export function maintenanceRequestDraft(input: MaintenanceRequestInput, today: Date): MaintenanceRequestDraft {
  const title = clip(input.title, 200, "what needs fixing");
  if (!title) throw new HubError("What needs fixing?");
  const where = clip(input.where.replace(/\s+/g, " "), 120, "where it is");
  if (!where) throw new HubError("Where is it?");
  const urgency = MAINTENANCE_URGENCY.find((item) => item.value === input.urgency.trim());
  if (!urgency) throw new HubError("Choose how soon it needs attention.");
  const details = clip(input.details, 1500, "the details");
  if (!details) throw new HubError("Say what's wrong.");
  const neededBy = urgency.days === null ? "" : formatUsDate(addUtcDays(today, urgency.days));
  const lines = [`Where: ${where}`, `How soon: ${urgency.value}`, `What's wrong: ${details}`];
  return { title, neededBy, details: lines.join("\n"), link: input.link.trim() };
}

/** "Fellowship Hall kitchen. Today" for an alert, from the write-up. */
export function maintenanceSummary(details: string): string {
  const fields = new Map<string, string>();
  for (const line of details.split("\n")) {
    const at = line.indexOf(":");
    if (at > 0) fields.set(line.slice(0, at).trim(), line.slice(at + 1).trim());
  }
  const where = fields.get("Where") ?? "";
  const soon = fields.get("How soon") ?? "";
  return [where, soon ? `Needed: ${soon.toLowerCase()}` : ""].filter(Boolean).join(". ");
}
