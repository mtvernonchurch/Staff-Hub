import "server-only";
import type { HubStore } from "@/lib/data/types";
import type { PresentationFileSlot } from "@/lib/domain/presentation-request";
import { saveGraphic } from "@/lib/graphics/store";

/**
 * Stores a presentation upload in the Staff Hub Graphics folder
 * (Hub Settings "Graphics Folder", or GOOGLE_GRAPHICS_FOLDER_ID).
 * This is the same folder other request forms use.
 * It does not use the drafts folder, and it does not copy the file into a
 * finalized-packages folder.
 */
export async function savePresentationFile(store: HubStore, file: File, slot: PresentationFileSlot, label: string): Promise<string> {
  const saved = await saveGraphic(store, file, `${label} ${slot}`);
  return saved.link;
}
