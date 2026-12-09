import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Palette } from "lucide-react";
import { OutLink, PageHeader } from "@/components/ui";
import { isAdmin } from "@/lib/domain/access";
import { GRAPHICS_DRIVE_FOLDER, graphicsEmailForRequest } from "@/lib/domain/graphics-request";
import { namesMatch, normalizeEmail } from "@/lib/domain/people";
import { requireStaff } from "@/lib/session";

export const metadata = { title: "Graphics request sent" };

export default async function GraphicsThanksPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; email?: string }>;
}) {
  const query = await searchParams;
  const id = query.id?.trim() ?? "";
  if (!id) redirect("/requests");
  const { staff, store } = await requireStaff();
  const request = (await store.listGraphicsRequests()).find((row) => row.id === id);
  if (!request) notFound();
  const mine = namesMatch(request.requestedBy, staff.name) || normalizeEmail(request.requesterEmail ?? "") === normalizeEmail(staff.email);
  if (!mine && !isAdmin(staff)) redirect("/requests");
  const email = graphicsEmailForRequest(request);
  const sent = query.email === "sent";
  const failed = query.email === "failed";

  return (
    <>
      <PageHeader
        kicker="Graphics"
        icon={Palette}
        title="Thank you"
        lede="Your graphics request is in the Staff Hub. Finished graphics will be shared from the Staff Hub Graphics folder in Drive."
      />
      <p className="hint"><Link href="/requests">Back to requests</Link></p>
      <section className="card">
        <p>
          <OutLink href={GRAPHICS_DRIVE_FOLDER}>Open the Staff Hub Graphics folder</OutLink>
        </p>
        {sent ? <p className="hint">A copy of this request was emailed, and replies go to {request.requesterEmail}.</p> : null}
        {failed ? <p className="banner banner-error" role="alert">The request is saved, but the email did not send. Someone can still see it in the Hub.</p> : null}
        {!sent ? (
          <>
            <h2>Email preview</h2>
            <p className="hint">No email was sent. This is the message that would go out once mail is configured.</p>
            <p><strong>{email.subject}</strong></p>
            <p className="hint">Reply-To: {email.replyTo || "—"}</p>
            <pre className="prose">{email.text}</pre>
          </>
        ) : null}
      </section>
    </>
  );
}
