import "server-only";
import { dataMode } from "@/lib/config";
import type { HubStore } from "@/lib/data/types";
import { GRAPHICS_DRIVE_FOLDER } from "@/lib/domain/graphics-request";
import { finalFolderId } from "@/lib/graphics/folders";
import { driveAccessToken } from "@/lib/graphics/store";
import { HubError } from "@/lib/hub-error";

const FILES = "https://www.googleapis.com/drive/v3/files";

function quotaMessage(detail: string): string | null {
  if (/storageQuotaExceeded|quotaExceeded|storage quota/i.test(detail)) {
    return "Drive refused the upload because the service account has no My Drive storage. Move the Staff Hub Graphics folder into a Shared drive and share it with the service account as Content manager.";
  }
  return null;
}

async function driveJson(token: string, url: string, init: RequestInit, failure: string): Promise<{ id?: string; files?: { id: string }[] }> {
  const response = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const detail = await response.text();
  if (!response.ok) {
    const quota = quotaMessage(detail);
    if (quota) throw new HubError(quota);
    throw new HubError(failure);
  }
  return detail ? (JSON.parse(detail) as { id?: string; files?: { id: string }[] }) : {};
}

async function monthFolder(token: string, parent: string, month: string): Promise<string> {
  const safeMonth = month.replace(/[^0-9-]/g, "");
  const q = [`name = '${safeMonth}'`, "mimeType = 'application/vnd.google-apps.folder'", `'${parent}' in parents`, "trashed = false"].join(" and ");
  const listed = await driveJson(
    token,
    `${FILES}?q=${encodeURIComponent(q)}&fields=files(id)&supportsAllDrives=true&includeItemsFromAllDrives=true&corpora=allDrives`,
    { method: "GET" },
    "The hub could not look for this month's graphics folder.",
  );
  if (listed.files?.[0]?.id) return listed.files[0].id;
  const created = await driveJson(
    token,
    `${FILES}?supportsAllDrives=true&fields=id`,
    {
      method: "POST",
      body: JSON.stringify({ name: safeMonth, mimeType: "application/vnd.google-apps.folder", parents: [parent] }),
    },
    "The hub could not create this month's graphics folder. The service account needs Content manager on that Shared drive folder.",
  );
  if (!created.id) throw new HubError("The hub could not create this month's graphics folder.");
  return created.id;
}

/**
 * Copies the approved files into YYYY-MM under the Staff Hub Graphics folder.
 * Sample mode does not call Drive. It records the folder the files would land in.
 */
export async function publishApprovedFiles(
  store: HubStore,
  files: { id: string; name: string }[],
  month: string,
): Promise<{ url: string; sample: boolean }> {
  if (dataMode() !== "sheets") return { url: GRAPHICS_DRIVE_FOLDER, sample: true };
  const parent = await finalFolderId(store);
  const token = await driveAccessToken();
  const folder = await monthFolder(token, parent, month);
  for (const file of files) {
    await driveJson(
      token,
      `${FILES}/${encodeURIComponent(file.id)}/copy?supportsAllDrives=true&fields=id`,
      { method: "POST", body: JSON.stringify({ name: file.name, parents: [folder] }) },
      "The approved file could not be copied into the Staff Hub Graphics folder.",
    );
  }
  return { url: `https://drive.google.com/drive/folders/${folder}`, sample: false };
}
