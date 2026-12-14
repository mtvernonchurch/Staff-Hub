import { PresentationForm } from "@/components/presentation-form";
import { PRESENTATION_PRIVACY_NOTE, formOpenedAt } from "@/lib/domain/presentation-request";
import { chicagoToday, formatUsDate, toInputDate } from "@/lib/domain/dates";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sunday Service Presentation" };

export default async function PresentationRequestPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const query = await searchParams;
  const today = toInputDate(formatUsDate(chicagoToday()));

  return (
    <main className="sign-in present-page">
      <section className="sign-card present-card">
        <p className="kicker">Mt Vernon Church · Columbus</p>
        <h1>Sunday Service Presentation</h1>
        <p>
          This form is for an outside group: a mission partner, a ministry partner, or an event partner. Pastoral Leadership decides
          whether the group presents during a Sunday service, including any stage time. Ask in writing at least 4 weeks ahead.
        </p>
        <p className="hint">{PRESENTATION_PRIVACY_NOTE}</p>
        <PresentationForm today={today} openedAt={formOpenedAt()} error={query.error} />
      </section>
    </main>
  );
}
