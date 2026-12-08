import "server-only";
import type { HubStore } from "@/lib/data/types";
import { checkRequestFile, saveGraphic } from "@/lib/graphics/store";

/** Saves the file once the request has passed its checks, and gives back its Drive link. */
export type SaveFile = (label: string) => Promise<string>;

/**
 * Reads the optional file dropped into a request form. The file is checked now,
 * but only saved to Drive once the rest of the request is valid, so a request
 * with a mistake in it doesn't leave a stray file behind.
 */
export function requestFileFromForm(formData: FormData, store: HubStore): SaveFile | undefined {
  const raw = formData.get("file");
  const file = checkRequestFile(raw instanceof File ? raw : null);
  if (!file) return undefined;
  return async (label) => (await saveGraphic(store, file, label)).link;
}
