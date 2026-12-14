import type { HubStore, PresentationRequest } from "@/lib/data/types";
import { chicagoToday, formatUsDate } from "@/lib/domain/dates";
import { newId } from "@/lib/domain/ids";
import { normalizeEmail } from "@/lib/domain/people";
import {
  PRESENTATION_NOTIFY_SETTING,
  PRESENTATION_REVIEWERS_SETTING,
  canReviewPresentations,
  checkPresentationFiles,
  presentationAlertBody,
  presentationDecision,
  presentationDraft,
  presentationFileLine,
  presentationNotifyAddress,
  spamVerdict,
  type PresentationFormInput,
  type PresentationRateLimit,
  type PresentationUpload,
} from "@/lib/domain/presentation-request";
import { HubError } from "@/lib/hub-error";
import type { Deps } from "@/lib/services/hub";
import { isAdmin } from "@/lib/domain/access";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type PresentationSavedFile = {
  meta: PresentationUpload;
  save: (label: string) => Promise<string>;
};

type SubmitDeps = {
  store: HubStore;
  today?: Date;
  now?: number;
  ip?: string;
  rateLimit?: PresentationRateLimit;
  env?: Record<string, string | undefined>;
  files?: PresentationSavedFile[];
  /** Called only with the staff notify address, never with the outside group's address. */
  send?: (input: { to: string; subject: string; body: string; row: PresentationRequest }) => Promise<void>;
};

async function setting(store: HubStore, key: string): Promise<string> {
  const settings = await store.listSettings();
  return settings.find((row) => row.key === key)?.value.trim() ?? "";
}

export async function presentationNotifySetting(store: HubStore): Promise<string> {
  return setting(store, PRESENTATION_NOTIFY_SETTING);
}

export async function presentationNotifyTo(store: HubStore, env: Record<string, string | undefined> = process.env): Promise<string> {
  return presentationNotifyAddress(await presentationNotifySetting(store), env);
}

export async function presentationReviewers(store: HubStore): Promise<string> {
  return setting(store, PRESENTATION_REVIEWERS_SETTING);
}

/**
 * Saves a public presentation request. Spam and validation run before any
 * file is stored. The notify email, when it is set and is not the group's
 * own address, is the only message this sends.
 */
export async function submitPresentationRequest(
  deps: SubmitDeps,
  input: PresentationFormInput & { honeypot: string; openedAt: string },
): Promise<PresentationRequest> {
  const now = deps.now ?? Date.now();
  const limiter = deps.rateLimit;
  const ip = deps.ip?.trim() || "unknown";
  const verdict = spamVerdict({
    honeypot: input.honeypot,
    openedAt: input.openedAt,
    now,
    recentCount: limiter ? limiter.count(ip, now) : 0,
  });
  if (!verdict.ok) {
    if (verdict.code === "spam") limiter?.add(ip, now);
    throw new HubError(verdict.message);
  }
  const today = deps.today ?? chicagoToday();
  const draft = presentationDraft(input, today);
  const files = deps.files ?? [];
  checkPresentationFiles(files.map((file) => file.meta));
  const stored: string[] = [];
  for (const file of files) stored.push(presentationFileLine(file.meta.slot, await file.save(draft.organization)));
  const stamp = formatUsDate(today);
  const row: PresentationRequest = {
    ...draft,
    id: newId("pre"),
    files: stored.join("\n"),
    status: "Submitted",
    approvedDate: "",
    approvedMinutes: "",
    notes: "",
    created: stamp,
    updated: stamp,
  };
  await deps.store.createPresentationRequest(row);
  limiter?.add(ip, now);
  await notifyStaff(deps, row);
  return row;
}

async function notifyStaff(deps: SubmitDeps, row: PresentationRequest): Promise<void> {
  if (!deps.send) return;
  const to = await presentationNotifyTo(deps.store, deps.env ?? process.env);
  if (!to || to === normalizeEmail(row.contactEmail)) return;
  try {
    await deps.send({
      to,
      subject: `Sunday Service Presentation: ${row.organization}`,
      body: presentationAlertBody(row),
      row,
    });
  } catch (error) {
    console.error("presentation alert failed", error instanceof Error ? error.message : "unknown");
  }
}

export async function updatePresentationRequest(
  deps: Deps,
  id: string,
  input: { status: string; approvedDate: string; approvedMinutes: string; notes: string },
): Promise<PresentationRequest> {
  if (!deps.actor.active) throw new HubError("Your staff record is inactive. Ask an admin to turn it back on.");
  if (!canReviewPresentations(deps.actor, await presentationReviewers(deps.store))) {
    throw new HubError("Pastoral Leadership reviews presentation requests.");
  }
  const existing = await deps.store.getPresentationRequest(id);
  if (!existing) throw new HubError("That presentation request is no longer on the board.");
  const decision = presentationDecision(input);
  const next: PresentationRequest = { ...existing, ...decision, updated: formatUsDate(deps.today ?? chicagoToday()) };
  await deps.store.updatePresentationRequest(id, next);
  return next;
}

export async function setPresentationNotifyEmail(deps: Deps, value: string): Promise<void> {
  if (!deps.actor.active) throw new HubError("Your staff record is inactive. Ask an admin to turn it back on.");
  if (!isAdmin(deps.actor)) throw new HubError("Only an admin can choose who is emailed about presentation requests.");
  const email = value.trim();
  if (email && !EMAIL.test(email)) throw new HubError("Use an email address, or leave it blank to use PRESENTATION_NOTIFY_EMAIL.");
  await deps.store.setSetting(PRESENTATION_NOTIFY_SETTING, email ? normalizeEmail(email) : "");
}

export async function setPresentationReviewers(deps: Deps, value: string): Promise<void> {
  if (!deps.actor.active) throw new HubError("Your staff record is inactive. Ask an admin to turn it back on.");
  if (!isAdmin(deps.actor)) throw new HubError("Only an admin can choose who else can open the presentation board.");
  const list = value.trim();
  if (list.length > 300) throw new HubError("Keep that list under 300 characters.");
  await deps.store.setSetting(PRESENTATION_REVIEWERS_SETTING, list);
}
