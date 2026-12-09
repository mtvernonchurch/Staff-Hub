import type { HubStore } from "@/lib/data/types";

/** Hub Settings key for the shared folder finished graphics are copied into. */
export const GRAPHICS_FOLDER_SETTING = "Graphics Folder";

/** Hub Settings key for the private folder that holds drafts. Not the shared graphics folder. */
export const GRAPHICS_DRAFTS_FOLDER_SETTING = "Graphics Drafts Folder";

/**
 * Staff Hub Graphics folder. Used when Hub Settings and GOOGLE_GRAPHICS_FOLDER_ID
 * are both blank. Move this folder onto a Shared drive if uploads fail: a service
 * account has no My Drive storage quota.
 */
export const GRAPHICS_FINAL_FOLDER_ID = "1tA05e32_wsldiFaIb-ebhDCI_sufZuH6";

async function setting(store: HubStore, key: string): Promise<string> {
  const settings = await store.listSettings();
  return settings.find((row) => row.key === key)?.value.trim() ?? "";
}

/** The folder finished files are copied into. A Hub Setting or env value wins, so the folder can move. */
export async function finalFolderId(store: HubStore, env: Record<string, string | undefined> = process.env): Promise<string> {
  return (await setting(store, GRAPHICS_FOLDER_SETTING)) || env.GOOGLE_GRAPHICS_FOLDER_ID?.trim() || GRAPHICS_FINAL_FOLDER_ID;
}

/** Private drafts. Blank in sample mode is fine. Sheets mode has to set this or draft uploads stop. */
export async function draftsFolderId(store: HubStore, env: Record<string, string | undefined> = process.env): Promise<string> {
  return (await setting(store, GRAPHICS_DRAFTS_FOLDER_SETTING)) || env.GOOGLE_GRAPHICS_DRAFTS_FOLDER_ID?.trim() || "";
}
