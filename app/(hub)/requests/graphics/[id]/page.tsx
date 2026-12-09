import Link from "next/link";
import { notFound } from "next/navigation";
import {
  approveGraphicsAction,
  changesGraphicsAction,
  readyGraphicsAction,
  startGraphicsWorkAction,
  updateGraphicsRequestAction,
  uploadGraphicsDraftAction,
} from "@/app/(hub)/extra-actions";
import { FileDrop } from "@/components/file-drop";
import { FilePreview } from "@/components/file-preview";
import { StaffOptions } from "@/components/records";
import { StatusChip } from "@/components/status-chip";
import { SubmitButton } from "@/components/submit-button";
import { Flash, OutLink, PageHeader } from "@/components/ui";
import { authMode } from "@/lib/config";
import type { GraphicsVersion } from "@/lib/data/types";
import { isAdmin } from "@/lib/domain/access";
import { GRAPHICS_OWNER_SETTING, isShortNotice, splitList } from "@/lib/domain/desk";
import { chicagoToday, formatFriendly } from "@/lib/domain/dates";
import { graphicLink, graphicSrc } from "@/lib/domain/graphics";
import {
  canDecideGraphics,
  canHandleGraphics,
  changesEmailText,
  finalEmailText,
  graphicsChangesSubject,
  graphicsFinalSubject,
  graphicsReviewSubject,
  graphicsStatusLabel,
  looksLikeImage,
  parseFinalLink,
  reviewEmailText,
} from "@/lib/domain/graphics-request";
import { graphicsMailReady, graphicsRequestTo } from "@/lib/graphics/deliver";
import { siteUrl } from "@/lib/notify/config";
import { requireStaff } from "@/lib/session";
import { RequestFiles } from "@/components/request-files";
import { canChangeFiles } from "@/lib/domain/request-files";

export const metadata = { title: "Graphics request" };

function grouped(rows: GraphicsVersion[]): [number, GraphicsVersion[]][] {
  const map = new Map<number, GraphicsVersion[]>();
  for (const row of rows) {
    const list = map.get(row.version) ?? [];
    list.push(row);
    map.set(row.version, list);
  }
  return [...map.entries()].sort((a, b) => b[0] - a[0]);
}

export default async function GraphicsRequestPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; notice?: string; email?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const { staff, store } = await requireStaff();
  const [rows, people, versions, settings] = await Promise.all([
    store.listGraphicsRequests(),
    store.listStaff(),
    store.listGraphicsVersions(id),
    store.listSettings(),
  ]);
  const request = rows.find((row) => row.id === id);
  if (!request) notFound();
  const today = chicagoToday();
  const status = graphicsStatusLabel(request.status);
  const owner = settings.find((row) => row.key === GRAPHICS_OWNER_SETTING)?.value.trim() ?? "";
  const handler = canHandleGraphics(staff, request, owner);
  const decider = canDecideGraphics(staff, request);
  const admin = isAdmin(staff);
  const latest = versions.reduce((max, row) => Math.max(max, row.version), 0);
  const reviewVersion = request.reviewVersion ?? 0;
  const canStart = handler && (status === "Received" || status === "Changes requested");
  const canUpload = handler && (status === "In progress" || status === "Changes requested");
  const canReady = handler && (status === "In progress" || status === "Changes requested") && latest > reviewVersion;
  const canDecideNow = decider && status === "Ready for review";
  const short = isShortNotice(request.neededBy, today) && status !== "Approved" && request.status !== "Done";
  const groups = grouped(versions);
  const latestFiles = versions.filter((row) => row.version === latest);
  const pageUrl = `${siteUrl()}/requests/graphics/${request.id}`;
  const mailOn = graphicsMailReady();
  const final = parseFinalLink(request.finalLink ?? "");
  let email: { subject: string; to: string; replyTo?: string; text: string } | null = null;
  if (status === "Ready for review" && latestFiles.length > 0) {
    email = {
      subject: graphicsReviewSubject(request.event),
      to: request.requesterEmail || "the requester has no email on this request",
      text: reviewEmailText({
        event: request.event,
        version: latest,
        fileNames: latestFiles.map((row) => row.fileName),
        hasImage: latestFiles.some((row) => looksLikeImage(row.fileName)),
        url: pageUrl,
      }),
    };
  } else if (status === "Changes requested" && request.changeNote) {
    email = {
      subject: graphicsChangesSubject(request.event),
      to: graphicsRequestTo() || "GRAPHICS_REQUEST_TO is not set",
      replyTo: request.requesterEmail,
      text: changesEmailText({ event: request.event, name: request.requestedBy, note: request.changeNote }),
    };
  } else if (status === "Approved" && final.url) {
    const names = latestFiles.map((row) => row.fileName).join(", ");
    email = {
      subject: graphicsFinalSubject(request.event),
      to: [request.requesterEmail, graphicsRequestTo()].filter(Boolean).join(", ") || "the requester",
      text: finalEmailText({
        event: request.event,
        month: final.month,
        link: final.sample ? `${final.url} (sample save: ${final.month}/${names})` : final.url,
      }),
    };
  }

  return (
    <>
      <PageHeader kicker="Graphics and social" title={request.event} lede={`Asked by ${request.requestedBy}`} />
      <Flash error={query.error} notice={query.notice} />
      {query.email === "failed" ? <p className="banner banner-error">The email could not be sent. The message is below.</p> : null}
      <p className="hint"><Link href="/requests">Requests</Link></p>
      {authMode() === "mock" ? (
        <p className="banner">
          Sample mode does not send email or write to Drive. Open the account menu and use Preview as.
          Avery Quinn handles drafts. Blake Nguyen asked for the sample, so Blake approves it.
        </p>
      ) : null}
      <section className="card">
        {short ? <p className="banner banner-error">Needed in less than 7 days.</p> : null}
        <p className="meta">
          <StatusChip status={status} />
          <span>{request.ministry}</span>
          <span>Event {formatFriendly(request.eventDate)}</span>
          <span>Needed {formatFriendly(request.neededBy)}</span>
          <span>{request.assignedTo ? `Assigned to ${request.assignedTo}` : "Not assigned"}</span>
        </p>
        <p><strong>What it&apos;s for. </strong>{request.needed}</p>
        <p><strong>Where it will be used. </strong>{request.platforms}</p>
        {request.eventTime ? <p><strong>Time. </strong>{request.eventTime}</p> : null}
        {request.location ? <p><strong>Location. </strong>{request.location}</p> : null}
        {request.requesterEmail ? <p><strong>Email. </strong>{request.requesterEmail}</p> : null}
        <p className="prose">{request.description}</p>
        {request.notes ? <p className="note">{request.notes}</p> : null}
        {request.changeNote && status === "Changes requested" ? <p className="note"><strong>Changes. </strong>{request.changeNote}</p> : null}
        {status === "Approved" ? (
          <p>
            <strong>Approved. </strong>
            {request.approvedBy || "Someone"}
            {request.approvedOn ? ` on ${request.approvedOn}` : ""}.
            {final.sample ? ` Sample mode did not write to Drive. The files would be copied to ${final.month}.` : final.month ? ` Saved in ${final.month}.` : ""}
            {final.url ? <> <OutLink href={final.url}>Open the folder</OutLink></> : null}
          </p>
        ) : null}
        {splitList(request.links).map((link) => <p key={link}><OutLink href={link}>{link}</OutLink></p>)}
        <RequestFiles cell={request.file} kind="graphics" id={request.id} returnTo={`/requests/graphics/${request.id}`} canChange={canChangeFiles(staff, request)} />
        {admin ? (
          <form action={updateGraphicsRequestAction} className="stack-form">
            <input type="hidden" name="returnTo" value={`/requests/graphics/${request.id}`} />
            <input type="hidden" name="id" value={request.id} />
            <label className="field">Assign to
              <select name="assignedTo" defaultValue={request.assignedTo}>
                <option value="">Unassigned</option>
                <StaffOptions staff={people} />
              </select>
            </label>
            <SubmitButton className="btn btn-primary">Save assignment</SubmitButton>
          </form>
        ) : null}
      </section>

      <section className="card">
        <h2>Drafts</h2>
        <p className="hint">Drafts stay with this request. They are not put in the shared graphics folder until someone approves them.</p>
        {groups.length === 0 ? <p className="hint">No drafts yet.</p> : null}
        {groups.map(([version, files]) => (
          <div key={version}>
            <h3>Version {version}</h3>
            <p className="meta">
              <span>{files[0]?.uploadedBy}</span>
              <span>{files[0]?.uploadedAt}</span>
            </p>
            <ul className="request-files">
              {files.map((file) => (
                <li key={file.id}>
                  {looksLikeImage(file.fileName) ? <FilePreview src={graphicSrc(graphicLink(file.fileId))} /> : null}
                  <a href={`/api/graphics/${file.fileId}?download=1`}>{file.fileName}</a>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {canStart ? (
          <form action={startGraphicsWorkAction}>
            <input type="hidden" name="id" value={request.id} />
            <SubmitButton className="btn btn-primary">{status === "Changes requested" ? "Mark in progress" : "Start work"}</SubmitButton>
          </form>
        ) : null}
        {canUpload ? (
          <form action={uploadGraphicsDraftAction} className="stack-form">
            <input type="hidden" name="id" value={request.id} />
            <FileDrop name="draft" multiple label="Draft files" hint="images or a PDF, 4 MB together. Each save is the next version." />
            <SubmitButton className="btn btn-primary">Save draft</SubmitButton>
          </form>
        ) : null}
        {canReady ? (
          <form action={readyGraphicsAction}>
            <input type="hidden" name="id" value={request.id} />
            <SubmitButton className="btn btn-primary">Ready for review</SubmitButton>
          </form>
        ) : null}
        {handler && status === "In progress" && latest === 0 ? <p className="hint">Upload a draft before you send it for review.</p> : null}
        {handler && status === "Changes requested" && latest <= reviewVersion ? <p className="hint">Upload a new version, then send it for review again.</p> : null}
      </section>

      <section className="card" id="changes">
        <h2>Review</h2>
        {status === "Ready for review" && !canDecideNow ? <p className="hint">Waiting on {request.requestedBy} to approve this or ask for changes. Opening this page does not approve it.</p> : null}
        {canDecideNow ? (
          <>
            <form action={approveGraphicsAction}>
              <input type="hidden" name="id" value={request.id} />
              <SubmitButton className="btn btn-primary">Approve</SubmitButton>
            </form>
            <form action={changesGraphicsAction} className="stack-form">
              <input type="hidden" name="id" value={request.id} />
              <label className="field">What needs to change
                <textarea name="note" required rows={4} placeholder="Say what to change" />
              </label>
              <SubmitButton>Request changes</SubmitButton>
            </form>
          </>
        ) : null}
        {status !== "Ready for review" && status !== "Approved" ? <p className="hint">Approve and request changes show up here when a draft is ready for review.</p> : null}
      </section>

      {email ? (
        <section className="card">
          <h2>{mailOn && query.email === "sent" ? "Email sent" : "Email preview"}</h2>
          <p className="hint">{mailOn ? "This is the message for the current step." : "Sample mode shows this instead of sending it."}</p>
          <p><strong>To. </strong>{email.to}</p>
          {email.replyTo ? <p><strong>Reply-To. </strong>{email.replyTo}</p> : null}
          <p><strong>Subject. </strong>{email.subject}</p>
          <pre className="prose">{email.text}</pre>
        </section>
      ) : null}
    </>
  );
}
