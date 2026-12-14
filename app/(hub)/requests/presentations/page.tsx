import Link from "next/link";
import { Mic } from "lucide-react";
import { setPresentationNotifyAction, setPresentationReviewersAction } from "@/app/(hub)/requests/presentations/actions";
import { CopyLink } from "@/components/copy-link";
import { PresentationBoard } from "@/components/presentation-board";
import { SubmitButton } from "@/components/submit-button";
import { Flash, PageHeader } from "@/components/ui";
import { isAdmin } from "@/lib/domain/access";
import { PRESENT_PATH, canReviewPresentations, presentationNotifyAddress } from "@/lib/domain/presentation-request";
import { siteUrl } from "@/lib/notify/config";
import { requireStaff } from "@/lib/session";
import { presentationNotifySetting, presentationReviewers } from "@/lib/services/presentation-requests";

export const metadata = { title: "Sunday Service Presentation" };

export default async function PresentationBoardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const query = await searchParams;
  const { staff, store } = await requireStaff();
  const [reviewers, notifySetting, rows] = await Promise.all([
    presentationReviewers(store),
    presentationNotifySetting(store),
    store.listPresentationRequests(),
  ]);
  const allowed = canReviewPresentations(staff, reviewers);
  const notifyTo = presentationNotifyAddress(notifySetting, process.env);
  const formUrl = `${siteUrl()}${PRESENT_PATH}`;
  const waiting = rows.filter((row) => row.status === "Submitted").length;

  return (
    <>
      <PageHeader
        kicker="Requests"
        icon={Mic}
        title="Sunday Service Presentation"
        lede="Outside groups ask here to present on a Sunday. Pastoral Leadership decides, including stage time. The hub does not email the group."
      />
      <Flash error={query.error} notice={query.notice} />
      <section className="card">
        <h2>Public form</h2>
        <p className="hint">Share this link with a mission partner, ministry partner, or event partner. They do not need a staff sign-in.</p>
        <CopyLink url={formUrl} />
      </section>
      {allowed ? (
        <>
          <p className="hint">
            {waiting > 0 ? `${waiting} ${waiting === 1 ? "request is" : "requests are"} waiting on a decision.` : "Nothing is waiting on a decision."}{" "}
            {notifyTo ? `New requests email ${notifyTo}.` : "No notify email is set, so a new request stays on this board and is not emailed."}
          </p>
          <PresentationBoard rows={rows} />
          {isAdmin(staff) ? (
            <section className="card" style={{ marginTop: 16 }}>
              <h2>Who hears about a new request</h2>
              <p className="hint">
                Hub Settings &quot;Presentation Notify Email&quot; wins. If that cell is blank, the hub uses PRESENTATION_NOTIFY_EMAIL. Either way the mail
                comes from NOTIFY_EMAIL_FROM. The outside group is never emailed.
              </p>
              <form action={setPresentationNotifyAction} className="stack-form">
                <input type="hidden" name="returnTo" value="/requests/presentations" />
                <label className="field">
                  Email
                  <input name="notifyEmail" type="email" defaultValue={notifySetting} placeholder="name@mtvernon.church" />
                </label>
                <SubmitButton className="btn">Save email</SubmitButton>
              </form>
              <form action={setPresentationReviewersAction} className="stack-form">
                <input type="hidden" name="returnTo" value="/requests/presentations" />
                <label className="field">
                  Also let these people open the board
                  <span>Names or emails, separated by commas. Admins and anyone with Pastor in their title can already open it.</span>
                  <input name="reviewers" defaultValue={reviewers} />
                </label>
                <SubmitButton className="btn">Save reviewers</SubmitButton>
              </form>
            </section>
          ) : null}
        </>
      ) : (
        <section className="card" style={{ marginTop: 16 }}>
          <h2>Pastoral Leadership reviews these</h2>
          <p>The requests themselves are visible to Pastoral Leadership and the Executive Pastor. You can still copy the public form link above.</p>
          <p>
            <Link href="/requests">Back to requests</Link>
          </p>
        </section>
      )}
    </>
  );
}
