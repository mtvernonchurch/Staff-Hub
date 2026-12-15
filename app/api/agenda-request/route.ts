import { getStore } from "@/lib/data";
import { sendAgendaRequests } from "@/lib/services/agenda";

export const dynamic = "force-dynamic";

/**
 * Monday agenda request. Vercel Cron calls GET with
 * `Authorization: Bearer $CRON_SECRET`. The schedule is UTC; the handler
 * decides whether it is time in America/Chicago and sends at most once.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  const header = request.headers.get("authorization");
  if (!secret || header !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await sendAgendaRequests(await getStore(), new Date());
  console.log("agenda request", JSON.stringify(result));
  return Response.json(result);
}
