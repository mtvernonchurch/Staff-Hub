import Link from "next/link";
import { List } from "lucide-react";
import { addAgendaItemAction } from "@/app/(hub)/meetings/agenda-actions";
import { SubmitButton } from "@/components/submit-button";
import { Flash, PageHeader } from "@/components/ui";
import { meetingForAgenda } from "@/lib/domain/agenda";
import { chicagoToday } from "@/lib/domain/dates";
import { meetingWhen } from "@/lib/domain/meeting-time";
import { requireStaff } from "@/lib/session";

export const metadata = { title: "Add an agenda item" };

export default async function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const query = await searchParams;
  const { staff, store } = await requireStaff();
  const today = chicagoToday();
  const [meetings, people] = await Promise.all([store.listMeetings(), store.listStaff()]);
  const meeting = meetingForAgenda(meetings, today);
  const active = people.filter((person) => person.active);

  return (
    <>
      <PageHeader
        kicker="Staff meeting"
        icon={List}
        title="Add an agenda item"
        lede={meeting ? `This goes on ${meeting.title}, ${meetingWhen(meeting)}.` : "This opens this week's Monday meeting and adds your item there."}
      />
      <Flash error={query.error} notice={query.notice} />
      <p className="hint"><Link href="/meetings">All meetings</Link></p>
      <form action={addAgendaItemAction} className="card stack-form">
        <label className="field">
          What should we cover?
          <input name="title" required maxLength={200} placeholder="Lobby team for Sunday" />
        </label>
        <label className="field">
          Details, if you want them
          <textarea name="details" rows={4} maxLength={2000} placeholder="Optional. A sentence or two is plenty." />
        </label>
        <label className="field">
          Who is bringing it?
          <select name="owner" defaultValue={staff.name}>
            {active.map((person) => (
              <option key={person.email} value={person.name}>{person.name}</option>
            ))}
          </select>
        </label>
        <SubmitButton className="btn btn-primary">Add to the meeting</SubmitButton>
      </form>
    </>
  );
}
