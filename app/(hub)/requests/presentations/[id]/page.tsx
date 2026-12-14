import Link from "next/link";
import { notFound } from "next/navigation";
import { Mic } from "lucide-react";
import { updatePresentationAction } from "@/app/(hub)/requests/presentations/actions";
import { SubmitButton } from "@/components/submit-button";
import { Flash, OutLink, PageHeader } from "@/components/ui";
import { formatFriendly, toInputDate } from "@/lib/domain/dates";
import {
  PRESENTATION_FILE_LABELS,
  PRESENTATION_STAGE_NOTES,
  PRESENTATION_STAGES,
  canReviewPresentations,
  isPresentationStage,
  presentationFiles,
  presentationWhen,
} from "@/lib/domain/presentation-request";
import { statusTone } from "@/lib/domain/request-desk";
import { requireStaff } from "@/lib/session";
import { presentationReviewers } from "@/lib/services/presentation-requests";

export const metadata = { title: "Sunday Service Presentation" };

export default async function PresentationRequestPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const { staff, store } = await requireStaff();
  const [reviewers, row] = await Promise.all([presentationReviewers(store), store.getPresentationRequest(id)]);
  if (!canReviewPresentations(staff, reviewers) || !row) notFound();
  const files = presentationFiles(row.files);
  const status = isPresentationStage(row.status) ? row.status : "Submitted";
  const returnTo = `/requests/presentations/${row.id}`;

  return (
    <>
      <PageHeader kicker="Sunday Service Presentation" icon={Mic} title={row.organization} lede={presentationWhen(row)} />
      <Flash error={query.error} notice={query.notice} />
      <p className="button-row">
        <Link href="/requests/presentations">Back to Sunday Service Presentations</Link>
      </p>
      {row.shortNotice ? (
        <p className="banner banner-warn" role="status">
          The Sunday they asked for is under 4 weeks away. Pastoral Leadership asks for 4 weeks. The request was still accepted.
        </p>
      ) : null}

      <section className="card">
        <div className="desk-row-top">
          <h2>Request</h2>
          <span className={`chip status-${statusTone(row.status)}`}>{row.status}</span>
        </div>
        <p className="hint">{isPresentationStage(row.status) ? PRESENTATION_STAGE_NOTES[row.status] : ""}</p>
        <dl className="detail-list">
          <div>
            <dt>Contact</dt>
            <dd>
              {row.contactName}
              <br />
              {row.contactEmail}
              <br />
              {row.contactPhone}
            </dd>
          </div>
          <div>
            <dt>Relationship</dt>
            <dd>{row.relationship === "Other" ? row.relationshipOther || "Other" : row.relationship}</dd>
          </div>
          <div>
            <dt>Asking for</dt>
            <dd>{row.asks}</dd>
          </div>
          <div>
            <dt>Presentation length</dt>
            <dd>{row.stageMinutes ? `${row.stageMinutes} minutes` : "—"}</dd>
          </div>
          <div>
            <dt>Who would speak</dt>
            <dd>{row.speaker || "—"}</dd>
          </div>
          <div>
            <dt>Summary</dt>
            <dd>{row.summary}</dd>
          </div>
          <div>
            <dt>Next step for the congregation</dt>
            <dd>{row.nextStep}</dd>
          </div>
          <div>
            <dt>Needs</dt>
            <dd>{[row.needs, row.needsOther].filter(Boolean).join(" · ") || "—"}</dd>
          </div>
          <div>
            <dt>Video link</dt>
            <dd>{row.videoLink ? <OutLink href={row.videoLink}>Open video link</OutLink> : "—"}</dd>
          </div>
          <div>
            <dt>Files</dt>
            <dd>
              {files.length === 0 ? (
                "None"
              ) : (
                <ul className="need-details">
                  {files.map((file) => (
                    <li key={file.link}>
                      <OutLink href={file.link}>{PRESENTATION_FILE_LABELS[file.slot] ?? "File"}</OutLink>
                    </li>
                  ))}
                </ul>
              )}
            </dd>
          </div>
          <div>
            <dt>Received</dt>
            <dd>{formatFriendly(row.created)}</dd>
          </div>
        </dl>
        <p className="hint">Any reply goes out from a person. The hub does not email this group.</p>
      </section>

      <section className="card" style={{ marginTop: 16 }}>
        <h2>Decision</h2>
        <p className="hint">Approved and Scheduled need the Sunday and the minutes Pastoral Leadership approved. Use 0 minutes for a slide or table with no stage time.</p>
        <form action={updatePresentationAction} className="stack-form">
          <input type="hidden" name="id" value={row.id} />
          <input type="hidden" name="returnTo" value={returnTo} />
          <label className="field">
            Stage
            <select name="status" defaultValue={status}>
              {PRESENTATION_STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Approved Sunday
            <input name="approvedDate" type="date" defaultValue={toInputDate(row.approvedDate)} />
          </label>
          <label className="field">
            Approved minutes
            <input name="approvedMinutes" inputMode="numeric" maxLength={2} defaultValue={row.approvedMinutes} />
          </label>
          <label className="field">
            Staff notes
            <textarea name="notes" defaultValue={row.notes} maxLength={2000} />
          </label>
          <SubmitButton className="btn btn-primary">Save</SubmitButton>
        </form>
      </section>
    </>
  );
}
