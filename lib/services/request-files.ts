import { chicagoToday, formatUsDate } from "@/lib/domain/dates";
import { assertRoomForFile, canChangeFiles, fileList, withFile, withoutFile, type FileKind } from "@/lib/domain/request-files";
import { HubError } from "@/lib/hub-error";
import { announce } from "@/lib/notify";
import { awayApprover } from "@/lib/services/desk";
import { assertActive, type Deps } from "@/lib/services/hub";

/** One request of any kind, as far as its files are concerned. */
type FileTarget = {
  title: string;
  requestedBy: string;
  /** Who has it now. For time away, whoever approves it. */
  assignedTo: string;
  file: string;
  path: string;
  save: (file: string, updated: string) => Promise<void>;
};

async function target(deps: Deps, kind: FileKind, id: string): Promise<FileTarget> {
  if (kind === "request") {
    const row = await deps.store.getRequest(id);
    if (!row) throw new HubError("That request is no longer on the list.");
    return {
      title: row.title,
      requestedBy: row.requestedBy,
      assignedTo: row.assignedTo,
      file: row.file ?? "",
      path: `/requests/${row.id}`,
      save: (file, updated) => deps.store.updateRequest(id, { file, updated }),
    };
  }
  if (kind === "graphics") {
    const row = (await deps.store.listGraphicsRequests()).find((item) => item.id === id);
    if (!row) throw new HubError("That graphics request is no longer on the list.");
    return {
      title: row.event,
      requestedBy: row.requestedBy,
      assignedTo: row.assignedTo,
      file: row.file ?? "",
      path: `/requests/graphics/${row.id}`,
      save: (file, updated) => deps.store.updateGraphicsRequest(id, { file, updated }),
    };
  }
  const row = (await deps.store.listTimeAway()).find((item) => item.id === id);
  if (!row) throw new HubError("That time away request is no longer on the list.");
  return {
    title: `${row.requestedBy} ${row.kind.toLowerCase()}`,
    requestedBy: row.requestedBy,
    assignedTo: await awayApprover(deps),
    file: row.file ?? "",
    path: `/requests/away/${row.id}`,
    save: (file, updated) => deps.store.updateTimeAway(id, { file, updated }),
  };
}

/**
 * Adds a file to a request after it was sent: a graphic that's ready now, or
 * the finished piece. The person who asked, whoever has it, and admins can.
 */
export async function addRequestFile(deps: Deps, kind: FileKind, id: string, saveFile: ((label: string) => Promise<string>) | undefined) {
  assertActive(deps.actor);
  if (!saveFile) throw new HubError("Choose a file to add.");
  const row = await target(deps, kind, id);
  if (!canChangeFiles(deps.actor, row)) throw new HubError("Only the person who asked, the person who has it, or an admin can add a file.");
  assertRoomForFile(row.file);
  // Checks first, then the upload, so a refused file never lands in Drive.
  const link = await saveFile(row.title);
  await row.save(withFile(row.file, link), formatUsDate(deps.today ?? chicagoToday()));
  await announce(deps, {
    type: "file.added",
    title: row.title,
    path: row.path,
    requestedBy: row.requestedBy,
    assignedTo: row.assignedTo,
  });
}

/** Takes a file off a request. The file stays in the Drive folder. */
export async function removeRequestFile(deps: Deps, kind: FileKind, id: string, link: string) {
  assertActive(deps.actor);
  const row = await target(deps, kind, id);
  if (!canChangeFiles(deps.actor, row)) throw new HubError("Only the person who asked, the person who has it, or an admin can remove a file.");
  const next = withoutFile(row.file, link);
  if (fileList(next).length === fileList(row.file).length) throw new HubError("That file is no longer on this request.");
  await row.save(next, formatUsDate(deps.today ?? chicagoToday()));
}
