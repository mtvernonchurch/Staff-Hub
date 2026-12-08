import { isImageType, readGraphic } from "@/lib/graphics/store";
import { requireStaff } from "@/lib/session";

/**
 * Shows an announcement graphic or a request's file to signed-in staff, or
 * downloads it with ?download=1. The file stays private in Google Drive.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { store } = await requireStaff();
  const graphic = await readGraphic(store, id);
  if (!graphic) return new Response("Not found", { status: 404 });
  const download = new URL(request.url).searchParams.get("download") === "1";
  const name = graphic.name.replace(/[^\w .()-]+/g, "").trim() || "file";
  // Only pictures are shown in the page. A PDF always downloads.
  const inline = isImageType(graphic.type) && !download;
  return new Response(graphic.body, {
    headers: {
      "Content-Type": graphic.type,
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${name}"`,
      "Content-Security-Policy": "sandbox; default-src 'none'; img-src 'self'",
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
