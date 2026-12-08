import type { StaffMember } from "@/lib/data/types";
import { isAdmin } from "@/lib/domain/access";
import { graphicId } from "@/lib/domain/graphics";
import { namesMatch } from "@/lib/domain/people";
import { HubError } from "@/lib/hub-error";

/** The most files one request keeps. */
export const MAX_REQUEST_FILES = 10;

/** The request kinds that can have files. */
export const FILE_KINDS = ["request", "graphics", "away"] as const;
export type FileKind = (typeof FILE_KINDS)[number];

export function isFileKind(value: string): value is FileKind {
  return (FILE_KINDS as readonly string[]).includes(value);
}

/** The File column holds one Drive link per line. */
export function fileList(cell: string | undefined): string[] {
  return (cell ?? "")
    .split(/\s*\n\s*/)
    .map((line) => line.trim())
    .filter((line) => Boolean(graphicId(line)));
}

export function withFile(cell: string | undefined, link: string): string {
  return [...fileList(cell), link].join("\n");
}

export function withoutFile(cell: string | undefined, link: string): string {
  const id = graphicId(link);
  return fileList(cell).filter((line) => graphicId(line) !== id).join("\n");
}

export function assertRoomForFile(cell: string | undefined): void {
  if (fileList(cell).length >= MAX_REQUEST_FILES) {
    throw new HubError(`A request can keep up to ${MAX_REQUEST_FILES} files. Remove one first.`);
  }
}

/**
 * Who can add or remove files on a request: the person who asked, the person
 * who has it (or decides it, for time away), and any admin.
 */
export function canChangeFiles(person: StaffMember, row: { requestedBy: string; assignedTo?: string }): boolean {
  if (!person.active) return false;
  if (isAdmin(person)) return true;
  if (namesMatch(person.name, row.requestedBy)) return true;
  return Boolean(row.assignedTo && namesMatch(person.name, row.assignedTo));
}
