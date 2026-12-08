import Link from "next/link";
import { notFound } from "next/navigation";
import { updateRequestAction } from "@/app/(hub)/actions";
import { Flash, OutLink, PageHeader } from "@/components/ui";
import { StaffOptions } from "@/components/records";
import { isAdmin } from "@/lib/domain/access";
import { formatFriendly } from "@/lib/domain/dates";
import { namesMatch } from "@/lib/domain/people";
import { allowedRequestStatuses, isCalendarRequest, isMaintenanceRequest, isSocialRequest, isSupplyOrder, routedNeed } from "@/lib/domain/permissions";
import { requireStaff } from "@/lib/session";
import { SubmitButton } from "@/components/submit-button";
import { RequestFiles } from "@/components/request-files";
import { canChangeFiles } from "@/lib/domain/request-files";

export const metadata = { title: "Request" };

export default async function RequestPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const { staff, store } = await requireStaff();
  const [request, people] = await Promise.all([store.getRequest(id), store.listStaff()]);
  if (!request) notFound();
  const options = allowedRequestStatuses(staff, request);
  const admin = isAdmin(staff);
  const assignee = Boolean(request.assignedTo && namesMatch(staff.name, request.assignedTo));
  const returnTo = `/requests/${request.id}`;
  const supplies = isSupplyOrder(request);
  const calendar = isCalendarRequest(request);
  const maintenance = isMaintenanceRequest(request);
  const social = isSocialRequest(request);
  const routed = Boolean(routedNeed(request));

  return (
    <>
      <PageHeader
        kicker={supplies ? "Office supplies" : calendar ? "Calendar" : maintenance ? "Maintenance" : social ? "Social media" : "Requests"}
        title={request.title}
        lede={`${request.status} · asked by ${request.requestedBy}`}
      />
      <Flash error={query.error} notice={query.notice} />
      <p className="hint"><Link href="/requests">All requests</Link></p>
      <section className="card">
        <p className="meta">
          <span>{request.neededBy ? `${calendar ? "On" : social ? "Post on" : "Needed"} ${formatFriendly(request.neededBy)}` : "No specific date"}</span>
          {request.assignedTo ? <span>Assigned to {request.assignedTo}</span> : <span>Not assigned</span>}
        </p>
        <p className="prose">{request.details}</p>
        {routed ? null : <p><strong>What&apos;s needed. </strong>{request.needed}</p>}
        {request.link ? <p><OutLink href={request.link}>{supplies ? "Where to buy it" : maintenance ? "Photo" : social ? "Graphic or photo" : "Reference link"}</OutLink></p> : null}
        {request.draftLink ? <p><OutLink href={request.draftLink}>Draft</OutLink></p> : null}
        <RequestFiles cell={request.file} kind="request" id={request.id} returnTo={returnTo} canChange={canChangeFiles(staff, request)} />
        {options.length > 0 ? (
          <form action={updateRequestAction} className="stack-form">
            <input type="hidden" name="returnTo" value={returnTo} />
            <input type="hidden" name="id" value={request.id} />
            {admin ? (
              <label className="field">Assign to
                <select name="assignedTo" defaultValue={request.assignedTo}>
                  <option value="">Unassigned</option>
                  <StaffOptions staff={people} />
                </select>
              </label>
            ) : null}
            {(admin || assignee) && !routed ? (
              <label className="field">Draft link <span>https, only needed to ask for review</span>
                <input name="draftLink" defaultValue={request.draftLink} placeholder="https://" />
              </label>
            ) : null}
            <label className="field">Move it to
              <select name="status" defaultValue={request.status}>
                <option value={request.status}>{request.status}</option>
                {options.filter((status) => status !== request.status).map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
            </label>
            <p className="hint">
              {supplies
                ? "Mark it Ordered when the order is placed, and Done when it arrives. The person who asked gets an alert each time."
                : calendar
                  ? "Mark it Done once it's on the Planning Center calendar. The person who asked gets an alert. If you decline it, tell them why."
                  : maintenance
                    ? "Pick someone in Assign to and save to hand it off; they get an alert. Mark it In progress when work starts and Done when it's fixed. The person who asked hears each step."
                  : social
                    ? "Mark it In progress while you write it, and Done once it's posted or scheduled. The person who asked hears each step."
                  : "Once it's assigned, it sits only on that person's list (until then, on the admins' lists). Ready for review waits on the person who asked, and their yes applies to the saved draft link. Done finishes it and clears it from everyone's list."}
            </p>
            <SubmitButton className="btn btn-primary">Save</SubmitButton>
          </form>
        ) : (
          <p className="hint">This request is finished.</p>
        )}
      </section>
    </>
  );
}
