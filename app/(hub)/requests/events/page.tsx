import Link from "next/link";
import { LayoutGrid } from "lucide-react";
import { EventBoard } from "@/components/event-board";
import { Flash, PageHeader } from "@/components/ui";
import { eventPlanWaiting } from "@/lib/domain/event-plan";
import { requireStaff } from "@/lib/session";

export const metadata = { title: "Event Board" };

export default async function EventBoardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const query = await searchParams;
  const { staff, store } = await requireStaff();
  const plans = await store.listEventPlans();
  const waiting = plans.filter((plan) => eventPlanWaiting(plan, staff)).length;

  return (
    <>
      <PageHeader
        kicker="Requests"
        icon={LayoutGrid}
        title="Event Board"
        lede="Every Event Plan lands here. The Executive Pastor approves it, the Administrative Director books it, and the Event Lead wraps it up."
      />
      <Flash error={query.error} notice={query.notice} />
      <div className="button-row">
        <Link className="btn btn-primary" href="/requests?new=event#new-request">
          New event plan
        </Link>
        <Link className="btn" href="/requests">
          All requests
        </Link>
      </div>
      <p className="hint">
        Do not promote an event or pay a deposit until it is on the calendar.{" "}
        {waiting > 0 ? `${waiting} ${waiting === 1 ? "plan needs" : "plans need"} you.` : "Nothing on the board needs you right now."}
      </p>
      <EventBoard plans={plans} />
    </>
  );
}
