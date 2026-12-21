import Link from "next/link";
import { Inbox, SquareCheck } from "lucide-react";
import { DeskList } from "@/components/desk-list";
import { ActionItemForm, ActionList } from "@/components/records";
import { Flash, PageHeader, cleanQuery } from "@/components/ui";
import { isAdmin } from "@/lib/domain/access";
import { chicagoToday, isClosedStatus } from "@/lib/domain/dates";
import { deskRows } from "@/lib/domain/request-desk";
import { mine, sortActionItems } from "@/lib/domain/view";
import { requireStaff } from "@/lib/session";
import { awayApprover, graphicsOwner } from "@/lib/services/desk";

export const metadata = { title: "Tasks" };

export default async function ActionItemsPage({
  searchParams,
}: {
  searchParams: Promise<{ scope?: string; status?: string; error?: string; notice?: string }>;
}) {
  const query = await searchParams;
  const { staff, store } = await requireStaff();
  const today = chicagoToday();
  const [items, meetings, people, requests, graphics, away, approver, owner] = await Promise.all([
    store.listActionItems(),
    store.listMeetings(),
    store.listStaff(),
    store.listRequests(),
    store.listGraphicsRequests(),
    store.listTimeAway(),
    awayApprover({ store }),
    graphicsOwner({ store }),
  ]);
  const scope = query.scope === "all" ? "all" : "mine";
  const status = query.status === "done" ? "done" : query.status === "all" ? "all" : "open";
  const scoped = scope === "mine" ? mine(items, staff.name) : items;
  const filtered = scoped.filter((item) => {
    if (status === "all") return true;
    if (status === "done") return isClosedStatus(item.status);
    return !isClosedStatus(item.status);
  });
  const returnTo = cleanQuery("/action-items", { scope, status });
  // Requests sit on the task list of whoever has them now. Finished requests stay on the Requests page.
  const openRequests = deskRows(requests, graphics, away, today, { awayApprover: approver, graphicsOwner: owner }).filter((row) => !row.finished);
  const requestRows = status === "done" ? [] : scope === "mine" ? openRequests.filter((row) => row.waitingOn(staff)) : openRequests;

  return (
    <>
      <PageHeader
        kicker="The one shared list"
        icon={SquareCheck}
        title="Tasks"
        lede="Everyone can see the list. You update what you own. An admin can assign work to someone else."
      />
      <Flash error={query.error} notice={query.notice} />
      <div className="filters" aria-label="Filters">
        <Filter href={cleanQuery("/action-items", { scope: "mine", status })} current={scope === "mine"}>Mine</Filter>
        <Filter href={cleanQuery("/action-items", { scope: "all", status })} current={scope === "all"}>Everyone</Filter>
        <Filter href={cleanQuery("/action-items", { scope, status: "open" })} current={status === "open"}>Open</Filter>
        <Filter href={cleanQuery("/action-items", { scope, status: "done" })} current={status === "done"}>Done</Filter>
        <Filter href={cleanQuery("/action-items", { scope, status: "all" })} current={status === "all"}>Any status</Filter>
      </div>
      <section className="card tone-action">
        <h2 className="sr-only">{scope === "mine" ? "Your tasks" : "Everyone's tasks"}</h2>
        <ActionList items={sortActionItems(filtered, today)} actor={staff} staff={people} meetings={meetings} today={today} returnTo={returnTo} />
        {status !== "done" ? (
          <section className="task-requests" aria-labelledby="task-requests-title">
            <h2 id="task-requests-title" className="with-icon">
              <Inbox aria-hidden size={16} strokeWidth={2} />
              <span>{scope === "mine" ? "Requests waiting on you" : "Open requests"}</span>
            </h2>
            <DeskList rows={requestRows} viewer={staff} empty={scope === "mine" ? "No requests are waiting on you." : "No open requests."} returnTo={returnTo} />
          </section>
        ) : null}
        <details>
          <summary>{isAdmin(staff) ? "Add or assign a task" : "Add a task for me"}</summary>
          <ActionItemForm actor={staff} staff={people} meetings={meetings} returnTo={returnTo} />
        </details>
      </section>
    </>
  );
}

function Filter({ href, current, children }: { href: string; current: boolean; children: React.ReactNode }) {
  return <Link className={current ? "btn btn-primary btn-small" : "btn btn-small"} href={href} aria-current={current ? "true" : undefined}>{children}</Link>;
}
