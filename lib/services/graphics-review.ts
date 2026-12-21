import type { GraphicsRequest, GraphicsVersion } from "@/lib/data/types";
import {
  assertChangeNote,
  assertGraphicsDecision,
  assertGraphicsProgress,
  assertGraphicsReady,
  assertGraphicsUpload,
  canDecideGraphics,
  canHandleGraphics,
  changesEmailText,
  finalEmailText,
  formatFinalLink,
  graphicsChangesSubject,
  graphicsFinalSubject,
  graphicsReviewSubject,
  graphicsStamp,
  graphicsStatusLabel,
  looksLikeImage,
  monthFolderName,
  reviewEmailText,
} from "@/lib/domain/graphics-request";
import { formatUsDate, chicagoToday } from "@/lib/domain/dates";
import { newId } from "@/lib/domain/ids";
import { HubError } from "@/lib/hub-error";
import { announce } from "@/lib/notify";
import { graphicsOwner } from "@/lib/services/desk";
import { assertActive, type Deps } from "@/lib/services/hub";

export type GraphicsMail = {
  sent: boolean;
  failed: boolean;
  to: string;
  subject: string;
  text: string;
};

export type GraphicsReviewIo = {
  saveDraft: (file: File, label: string) => Promise<{ id: string; name: string }>;
  publish: (files: { id: string; name: string }[], month: string) => Promise<{ url: string; sample: boolean }>;
  deliver: (message: {
    to: string[];
    replyTo?: string;
    subject: string;
    text: string;
    links?: { label: string; href: string }[];
    image?: { filename: string; type: string; bytes: Buffer };
  }) => Promise<GraphicsMail>;
  pageUrl: (id: string) => string;
  commsInbox: () => string;
  readImage?: (fileId: string) => Promise<{ filename: string; type: string; bytes: Buffer } | null>;
};

const HANDLER = "Only the graphics owner, the person assigned, or an admin can update a draft.";
const DECIDER = "Only the person who asked, or an address in APPROVER_OVERRIDE_EMAILS, can approve or request changes.";

function when(deps: Deps): Date {
  return deps.today ?? chicagoToday();
}

async function load(deps: Deps, id: string): Promise<GraphicsRequest> {
  const row = (await deps.store.listGraphicsRequests()).find((item) => item.id === id);
  if (!row) throw new HubError("That graphics request is no longer on the list.");
  return row;
}

async function drafts(deps: Deps, id: string): Promise<GraphicsVersion[]> {
  return deps.store.listGraphicsVersions(id);
}

function latestOf(rows: GraphicsVersion[]): GraphicsVersion[] {
  const latest = rows.reduce((max, row) => Math.max(max, row.version), 0);
  return rows.filter((row) => row.version === latest);
}

async function saveStatus(deps: Deps, before: GraphicsRequest, changes: Partial<GraphicsRequest>): Promise<GraphicsRequest> {
  const next = { ...changes, updated: formatUsDate(when(deps)) };
  await deps.store.updateGraphicsRequest(before.id, next);
  const after = { ...before, ...next };
  await announce(deps, { type: "graphics.updated", before, after });
  return after;
}

async function requireHandler(deps: Deps, row: GraphicsRequest): Promise<void> {
  assertActive(deps.actor);
  const owner = await graphicsOwner(deps);
  if (!canHandleGraphics(deps.actor, row, owner)) throw new HubError(HANDLER);
}

function requireDecider(deps: Deps, row: GraphicsRequest): void {
  assertActive(deps.actor);
  if (!canDecideGraphics(deps.actor, row)) throw new HubError(DECIDER);
}

export async function startGraphicsWork(deps: Deps, id: string): Promise<GraphicsRequest> {
  const row = await load(deps, id);
  await requireHandler(deps, row);
  assertGraphicsProgress(row.status);
  return saveStatus(deps, row, { status: "In progress" });
}

/**
 * Checks a graphics request off as done without the draft review, for work
 * finished outside the Hub or no longer needed. It leaves every list.
 */
export async function finishGraphicsRequest(deps: Deps, id: string): Promise<GraphicsRequest> {
  const row = await load(deps, id);
  await requireHandler(deps, row);
  const phase = graphicsStatusLabel(row.status);
  if (phase === "Ready for review") throw new HubError("This draft is waiting on the person who asked. They approve it or ask for changes.");
  if (!["Received", "In progress", "Changes requested"].includes(phase)) throw new HubError("This graphics request is already finished.");
  return saveStatus(deps, row, { status: "Done" });
}

export async function uploadGraphicsDrafts(deps: Deps, io: GraphicsReviewIo, id: string, files: File[]): Promise<number> {
  if (files.length === 0) throw new HubError("Choose an image or a PDF.");
  const row = await load(deps, id);
  await requireHandler(deps, row);
  assertGraphicsUpload(row.status);
  const existing = await drafts(deps, id);
  const version = existing.reduce((max, item) => Math.max(max, item.version), 0) + 1;
  const uploadedAt = graphicsStamp(when(deps));
  for (const file of files) {
    const saved = await io.saveDraft(file, row.event);
    await deps.store.createGraphicsVersion({
      id: newId("gfv"),
      requestId: id,
      version,
      fileId: saved.id,
      fileName: saved.name || file.name,
      uploadedBy: deps.actor.name,
      uploadedAt,
    });
  }
  await saveStatus(deps, row, {});
  return version;
}

export async function sendGraphicsForReview(deps: Deps, io: GraphicsReviewIo, id: string): Promise<GraphicsMail> {
  const row = await load(deps, id);
  await requireHandler(deps, row);
  const rows = await drafts(deps, id);
  assertGraphicsReady(row.status, rows.map((item) => item.version), row.reviewVersion ?? 0);
  const files = latestOf(rows);
  const version = files[0]?.version ?? 0;
  const imageFile = files.find((item) => looksLikeImage(item.fileName));
  const image = imageFile && io.readImage ? await io.readImage(imageFile.fileId) : null;
  const url = io.pageUrl(id);
  const text = reviewEmailText({
    event: row.event,
    version,
    fileNames: files.map((item) => item.fileName),
    hasImage: Boolean(imageFile),
    url,
  });
  await saveStatus(deps, row, { status: "Ready for review", reviewVersion: version });
  return io.deliver({
    to: row.requesterEmail ? [row.requesterEmail] : [],
    subject: graphicsReviewSubject(row.event),
    text,
    links: [
      { label: "Open the request", href: url },
      { label: "Request changes", href: `${url}#changes` },
    ],
    image: image ?? undefined,
  });
}

export async function requestGraphicsChanges(deps: Deps, io: GraphicsReviewIo, id: string, note: string): Promise<GraphicsMail> {
  const row = await load(deps, id);
  requireDecider(deps, row);
  assertGraphicsDecision(row.status);
  const changeNote = assertChangeNote(note);
  const text = changesEmailText({ event: row.event, name: deps.actor.name, note: changeNote });
  const inbox = io.commsInbox();
  await saveStatus(deps, row, { status: "Changes requested", changeNote });
  return io.deliver({
    to: inbox ? [inbox] : [],
    replyTo: row.requesterEmail,
    subject: graphicsChangesSubject(row.event),
    text,
  });
}

export async function approveGraphicsRequest(deps: Deps, io: GraphicsReviewIo, id: string): Promise<GraphicsMail> {
  const row = await load(deps, id);
  requireDecider(deps, row);
  assertGraphicsDecision(row.status);
  const files = latestOf(await drafts(deps, id));
  if (files.length === 0) throw new HubError("There is no draft to approve.");
  const month = monthFolderName(when(deps));
  const published = await io.publish(
    files.map((item) => ({ id: item.fileId, name: item.fileName })),
    month,
  );
  const names = files.map((item) => item.fileName).join(", ");
  const link = published.sample ? `${published.url} (sample save: ${month}/${names})` : published.url;
  const text = finalEmailText({ event: row.event, month, link });
  const inbox = io.commsInbox();
  const to = [row.requesterEmail ?? "", inbox].filter((email, index, all) => email && all.indexOf(email) === index);
  await saveStatus(deps, row, {
    status: "Approved",
    approvedBy: deps.actor.name,
    approvedOn: graphicsStamp(when(deps)),
    finalLink: formatFinalLink({ month, url: published.url, sample: published.sample }),
  });
  return io.deliver({
    to,
    subject: graphicsFinalSubject(row.event),
    text,
  });
}
