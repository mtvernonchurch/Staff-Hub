import type { HubStore } from "@/lib/data/types";
import { HubError } from "@/lib/hub-error";

/** Hub Settings key for announcement graphics and request attachments. Not approved finals. */
export const GRAPHICS_FOLDER_SETTING = "Graphics Folder";

/** Hub Settings key for the private folder that holds drafts. */
export const GRAPHICS_DRAFTS_FOLDER_SETTING = "Graphics Drafts Folder";

/** Optional override for where approved files are copied. Blank uses the Finalized Packages folder. */
export const GRAPHICS_FINALS_FOLDER_SETTING = "Graphics Finals Folder";

/**
 * Media & Communications shared drive, "4. Graphics > Finalized Packages".
 * Approved files are copied here, into a YYYY-MM subfolder. This is not the
 * Staff Hub Graphics folder used for announcement graphics and request attachments.
 */
export const GRAPHICS_FINAL_FOLDER_ID = "1f6iXJamUOLlR_OJIdaDNYmKyINRFz3hw";

async function setting(store: HubStore, key: string): Promise<string> {
  const settings = await store.listSettings();
  return settings.find((row) => row.key === key)?.value.trim() ?? "";
}

/**
 * Where an approved graphic is copied. Hub Settings "Graphics Folder" and
 * GOOGLE_GRAPHICS_FOLDER_ID are intentionally ignored: those hold request
 * attachments and announcement graphics, and must not receive finals.
 */
export async function finalFolderId(store: HubStore, env: Record<string, string | undefined> = process.env): Promise<string> {
  return (await setting(store, GRAPHICS_FINALS_FOLDER_SETTING)) || env.GOOGLE_GRAPHICS_FINALS_FOLDER_ID?.trim() || GRAPHICS_FINAL_FOLDER_ID;
}

/**
 * Announcement graphics and files attached to a request. Never the finals folder.
 * A missing id stops the upload instead of falling through to Finalized Packages.
 */
export async function requestFilesFolderId(store: HubStore, env: Record<string, string | undefined> = process.env): Promise<string> {
  const id = (await setting(store, GRAPHICS_FOLDER_SETTING)) || env.GOOGLE_GRAPHICS_FOLDER_ID?.trim() || "";
  if (!id) throw new HubError("No graphics folder is set yet. Add the Drive folder id to Hub Settings as Graphics Folder.");
  if (id === (await finalFolderId(store, env))) {
    throw new HubError("Request files stay out of Finalized Packages. Point Hub Settings Graphics Folder at a different folder.");
  }
  return id;
}

/** Private drafts. Blank in sample mode is fine. Sheets mode has to set this or draft uploads stop. */
export async function draftsFolderId(store: HubStore, env: Record<string, string | undefined> = process.env): Promise<string> {
  return (await setting(store, GRAPHICS_DRAFTS_FOLDER_SETTING)) || env.GOOGLE_GRAPHICS_DRAFTS_FOLDER_ID?.trim() || "";
}
