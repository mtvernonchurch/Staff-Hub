import "server-only";
import { JWT } from "google-auth-library";
import { dataMode } from "@/lib/config";
import type { HubStore } from "@/lib/data/types";
import { graphicLink } from "@/lib/domain/graphics";
import { HubError } from "@/lib/hub-error";
import { parseServiceAccount } from "@/lib/sheets/credentials";

/** The Hub Settings row with the Google Drive folder id where announcement graphics are saved. */
export const GRAPHICS_FOLDER_SETTING = "Graphics Folder";

/** Largest graphic the hub keeps. The browser shrinks bigger photos before sending. */
export const GRAPHIC_MAX_BYTES = 4 * 1024 * 1024;
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
/** A file dropped into a request can also be a PDF, such as a flyer or a print proof. */
const REQUEST_FILE_TYPES = [...IMAGE_TYPES, "application/pdf"];
const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive";

export type SavedGraphic = { id: string; link: string };
export type GraphicFile = { body: ArrayBuffer; type: string; name: string };


/** Checks an uploaded graphic: an image, and not too big. Blank means none was picked. */
export function checkGraphic(file: File | null): File | null {
  if (!file || file.size === 0) return null;
  if (!IMAGE_TYPES.includes(file.type)) throw new HubError("The graphic needs to be a PNG, JPG, WebP or GIF image.");
  if (file.size > GRAPHIC_MAX_BYTES) throw new HubError("That graphic is over 4 MB. Save a smaller copy and try again.");
  return file;
}

/** Checks a file dropped into a request: an image or a PDF, and not too big. Blank means none was picked. */
export function checkRequestFile(file: File | null): File | null {
  if (!file || file.size === 0) return null;
  if (!REQUEST_FILE_TYPES.includes(file.type)) throw new HubError("The file needs to be a PNG, JPG, WebP or GIF image, or a PDF.");
  if (file.size > GRAPHIC_MAX_BYTES) throw new HubError("That file is over 4 MB. Save a smaller copy and try again.");
  return file;
}

function safeName(name: string): string {
  return name.replace(/[^\w .()-]+/g, "").trim().slice(0, 120) || "graphic";
}

// Sample mode keeps uploads in memory, so the preview works without Google.
const sampleGraphics: Map<string, GraphicFile> = ((globalThis as { __hubSampleGraphics?: Map<string, GraphicFile> }).__hubSampleGraphics ??= new Map());

async function driveToken(): Promise<string> {
  const account = parseServiceAccount(process.env);
  const client = new JWT({ email: account.clientEmail, key: account.privateKey, scopes: [DRIVE_SCOPE] });
  const token = (await client.getAccessToken()).token;
  if (!token) throw new HubError("The hub could not sign in to Google Drive.");
  return token;
}

async function graphicsFolder(store: HubStore): Promise<string> {
  const settings = await store.listSettings();
  const id = settings.find((row) => row.key === GRAPHICS_FOLDER_SETTING)?.value.trim() || process.env.GOOGLE_GRAPHICS_FOLDER_ID?.trim() || "";
  if (!id) throw new HubError("No graphics folder is set yet. Add the Drive folder id to Hub Settings as Graphics Folder.");
  return id;
}

/** Saves a graphic to the Staff Hub Graphics folder in Google Drive (or memory, in sample mode). */
export async function saveGraphic(store: HubStore, file: File, label: string): Promise<SavedGraphic> {
  const body = await file.arrayBuffer();
  const name = `${safeName(label)} - ${safeName(file.name)}`;
  if (dataMode() !== "sheets") {
    const id = `sample${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    sampleGraphics.set(id, { body, type: file.type, name });
    return { id, link: graphicLink(id) };
  }
  const folder = await graphicsFolder(store);
  const token = await driveToken();
  const boundary = `hub${crypto.randomUUID()}`;
  const metadata = JSON.stringify({ name, parents: [folder], mimeType: file.type });
  const head = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: ${file.type}\r\n\r\n`;
  const tail = `\r\n--${boundary}--`;
  const response = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": `multipart/related; boundary=${boundary}` },
    body: new Blob([head, body, tail]),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    if (/accessNotConfigured|has not been used|SERVICE_DISABLED/i.test(detail)) {
      throw new HubError("The graphic could not be saved: the Google Drive API is off for the hub's Google project. An admin needs to turn it on in Google Cloud.");
    }
    throw new HubError("The graphic could not be saved to Google Drive. Check that the Staff Hub Graphics folder is shared with the hub.");
  }
  const { id } = (await response.json()) as { id: string };
  return { id, link: graphicLink(id) };
}

/**
 * Reads a graphic or request file for the hub to show or download. Only images
 * and PDFs inside the graphics folder are served, so this can't be used to read
 * any other file the hub can open.
 */
export async function readGraphic(store: HubStore, id: string): Promise<GraphicFile | null> {
  if (!/^[A-Za-z0-9_-]{10,}$/.test(id)) return null;
  if (dataMode() !== "sheets") return sampleGraphics.get(id) ?? null;
  const folder = await graphicsFolder(store);
  const token = await driveToken();
  const headers = { Authorization: `Bearer ${token}` };
  const meta = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?fields=name,mimeType,parents&supportsAllDrives=true`, { headers });
  if (!meta.ok) return null;
  const info = (await meta.json()) as { name?: string; mimeType?: string; parents?: string[] };
  if (!info.parents?.includes(folder) || !REQUEST_FILE_TYPES.includes(info.mimeType ?? "")) return null;
  const media = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media&supportsAllDrives=true`, { headers });
  if (!media.ok) return null;
  return { body: await media.arrayBuffer(), type: info.mimeType ?? "image/png", name: info.name ?? "file" };
}

/** Whether a file the hub serves is a picture it can show inline. */
export function isImageType(type: string): boolean {
  return IMAGE_TYPES.includes(type);
}
