/** Graphic links the hub saves look like a normal Google Drive file link. */
export function graphicId(link: string): string {
  const match = /^https:\/\/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,})\/view/.exec(link.trim());
  return match ? match[1] : "";
}

export function graphicLink(id: string): string {
  return `https://drive.google.com/file/d/${id}/view`;
}

/** The hub's own address for showing a graphic to signed-in staff. */
export function graphicSrc(link: string): string {
  const id = graphicId(link);
  return id ? `/api/graphics/${id}` : "";
}
