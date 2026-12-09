import { isFrameworkError } from "@/lib/framework";
import { HubError } from "@/lib/hub-error";
import { loadLiveMeeting } from "@/lib/meeting/live";
import { requireStaffFollower } from "@/lib/session";

/** This week's staff meeting for staff following along. The page checks this every few seconds. */
export async function GET() {
  try {
    await requireStaffFollower();
    return Response.json(await loadLiveMeeting(), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (isFrameworkError(error)) throw error;
    const message = error instanceof HubError ? error.message : "The meeting couldn't be loaded.";
    if (!(error instanceof HubError)) console.error(error instanceof Error ? error.message : error);
    return Response.json({ error: message }, { status: error instanceof HubError ? 403 : 500 });
  }
}
