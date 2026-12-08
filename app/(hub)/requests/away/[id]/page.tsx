import Link from "next/link";
import { notFound } from "next/navigation";
import { decideTimeAwayAction } from "@/app/(hub)/extra-actions";
import { Flash, PageHeader } from "@/components/ui";
import { formatFriendly } from "@/lib/domain/dates";
import { awayWaitingOn, decidesAway } from "@/lib/domain/desk";
import { requireStaff } from "@/lib/session";
import { awayApprover } from "@/lib/services/desk";
import { SubmitButton } from "@/components/submit-button";
import { RequestFiles } from "@/components/request-files";
import { canChangeFiles } from "@/lib/domain/request-files";

export const metadata = { title: "Time away" };

export default async function TimeAwayPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const { staff, store } = await requireStaff();
  const [rows, approver] = await Promise.all([store.listTimeAway(), awayApprover({ store })]);
  const request = rows.find((row) => row.id === id);
  if (!request) notFound();
  const decides = decidesAway(staff, request, approver);

  return (
    <>
      <PageHeader
        kicker="Time away"
        title={`${request.kind}${request.halfDay ? " · half day" : ""}`}
        lede={`${request.status} · asked by ${request.requestedBy}`}
      />
      <Flash error={query.error} notice={query.notice} />
      <p className="hint"><Link href="/requests">Requests</Link></p>
      <section className="card">
        <p className="meta">
          <span>{formatFriendly(request.start)}{request.end !== request.start ? ` – ${formatFriendly(request.end)}` : ""}</span>
          {request.coverage ? <span>Covered by {request.coverage}</span> : <span>No coverage named</span>}
        </p>
        {request.notes ? <p className="prose">{request.notes}</p> : null}
        <p><strong>Status. </strong>{request.status}{request.status === "Pending" ? ` · waiting on ${awayWaitingOn(request, approver)}` : ""}</p>
        {request.status === "Approved" ? <p className="hint">It&apos;s on the <Link href="/this-week">Calendar</Link> for the staff to see.</p> : null}
        <RequestFiles
          cell={request.file}
          kind="away"
          id={request.id}
          returnTo={`/requests/away/${request.id}`}
          canChange={canChangeFiles(staff, { requestedBy: request.requestedBy, assignedTo: approver })}
        />
        {decides && request.status === "Pending" ? (
          <div className="button-row">
            <form action={decideTimeAwayAction}>
              <input type="hidden" name="returnTo" value={`/requests/away/${request.id}`} />
              <input type="hidden" name="id" value={request.id} />
              <input type="hidden" name="status" value="Approved" />
              <SubmitButton className="btn btn-primary">Approve</SubmitButton>
            </form>
            <form action={decideTimeAwayAction}>
              <input type="hidden" name="returnTo" value={`/requests/away/${request.id}`} />
              <input type="hidden" name="id" value={request.id} />
              <input type="hidden" name="status" value="Denied" />
              <SubmitButton className="btn">Deny</SubmitButton>
            </form>
          </div>
        ) : null}
      </section>
    </>
  );
}
