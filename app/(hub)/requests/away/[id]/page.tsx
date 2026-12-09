import Link from "next/link";
import { notFound } from "next/navigation";
import {
  addTimeAwayToCalendarAction,
  decideTimeAwayAction,
  noteTimeAwayAction,
  resendTimeAwayAction,
} from "@/app/(hub)/extra-actions";
import { AwayFields } from "@/components/away-fields";
import { isAdmin } from "@/lib/domain/access";
import { namesMatch } from "@/lib/domain/people";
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
  const [rows, approver, people] = await Promise.all([store.listTimeAway(), awayApprover({ store }), store.listStaff()]);
  const request = rows.find((row) => row.id === id);
  if (!request) notFound();
  const decides = decidesAway(staff, request, approver);
  const mine = namesMatch(staff.name, request.requestedBy);
  const returnTo = `/requests/away/${request.id}`;
  const decider = awayWaitingOn(request, approver);
  const waitingWords =
    request.status === "Pending" ? ` · waiting on ${decider}`
    : request.status === "Needs changes" ? ` · waiting on ${request.requestedBy}` : "";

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
        <p><strong>Status. </strong>{request.status}{waitingWords}</p>

        {request.approverNote ? (
          <div className={`away-note${request.status === "Needs changes" ? " is-open" : ""}`}>
            <strong>Note from {decider === "an admin" ? "the approver" : decider}</strong>
            <p>{request.approverNote}</p>
          </div>
        ) : null}

        {request.status === "Approved" ? (
          <div className="away-calendar">
            <p className="hint">
              It&apos;s on the hub&apos;s <Link href="/this-week">Calendar</Link> for the staff to see
              {request.calendarEvent ? " and on the Staff Time Off Google calendar." : "."}
            </p>
            {!request.calendarEvent && (decides || isAdmin(staff)) ? (
              <form action={addTimeAwayToCalendarAction}>
                <input type="hidden" name="returnTo" value={returnTo} />
                <input type="hidden" name="id" value={request.id} />
                <p className="hint">It isn&apos;t on the Staff Time Off Google calendar yet.</p>
                <SubmitButton className="btn btn-small" pendingLabel="Adding…">Add to Google Calendar</SubmitButton>
              </form>
            ) : null}
          </div>
        ) : null}


        {decides && request.status === "Pending" ? (
          <div className="away-decide">
            <h2 className="request-files-title">Your decision</h2>
            <form action={decideTimeAwayAction}>
              <input type="hidden" name="returnTo" value={returnTo} />
              <input type="hidden" name="id" value={request.id} />
              <input type="hidden" name="status" value="Approved" />
              <SubmitButton className="btn btn-primary" pendingLabel="Approving…">Approve</SubmitButton>
            </form>
            <form action={noteTimeAwayAction} className="stack-form">
              <input type="hidden" name="returnTo" value={returnTo} />
              <input type="hidden" name="id" value={request.id} />
              <label className="field">Or add a note <span>it goes back to {request.requestedBy} to change and send again</span>
                <textarea name="note" required maxLength={1000} placeholder="For example: Can you check who's covering Sunday?" />
              </label>
              <SubmitButton className="btn" pendingLabel="Sending…">Send back with note</SubmitButton>
            </form>
            <form action={decideTimeAwayAction} className="away-deny">
              <input type="hidden" name="returnTo" value={returnTo} />
              <input type="hidden" name="id" value={request.id} />
              <input type="hidden" name="status" value="Denied" />
              <SubmitButton className="btn btn-small btn-ghost" pendingLabel="Denying…">Deny instead</SubmitButton>
            </form>
          </div>
        ) : null}

        {mine && request.status === "Needs changes" ? (
          <form action={resendTimeAwayAction} className="stack-form away-resend">
            <h2 className="request-files-title">Update and send again</h2>
            <input type="hidden" name="returnTo" value={returnTo} />
            <input type="hidden" name="id" value={request.id} />
            <AwayFields people={people.filter((person) => person.active)} row={request} />
            <SubmitButton className="btn btn-primary" pendingLabel="Sending…">Send back for approval</SubmitButton>
          </form>
        ) : null}
        <RequestFiles
          cell={request.file}
          kind="away"
          id={request.id}
          returnTo={returnTo}
          canChange={canChangeFiles(staff, { requestedBy: request.requestedBy, assignedTo: approver })}
        />
      </section>
    </>
  );
}
