import { readGraphic } from "@/lib/graphics/store";
import { requireStaff } from "@/lib/session";

/** Shows an announcement graphic to signed-in staff. The file stays private in Google Drive. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { store } = await requireStaff();
  const graphic = await readGraphic(store, id);
  if (!graphic) return new Response("Not found", { status: 404 });
  return new Response(graphic.body, {
    headers: {
      "Content-Type": graphic.type,
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
