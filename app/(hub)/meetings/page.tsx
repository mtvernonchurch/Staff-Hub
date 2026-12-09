import Link from "next/link";
import { createMeetingAction } from "@/app/(hub)/actions";
import { CalendarDays } from "lucide-react";
import { Heading } from "@/components/heading";
import { Flash, PageHeader } from "@/components/ui";
import { isAdmin } from "@/lib/domain/access";
import { chicagoToday, formatFriendly, formatUsDate, meetingLabel, splitMeetings, toInputDate, upcomingMonday } from "@/lib/domain/dates";
import { pickMondayMeeting } from "@/lib/domain/view";
import { requireStaff } from "@/lib/session";
import { SubmitButton } from "@/components/submit-button";

export const metadata = { title: "Meetings" };

export default async function MeetingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const query = await searchParams;
  const { staff, store } = await requireStaff();
  const today = chicagoToday();
  const [meetings, people] = await Promise.all([store.listMeetings(), store.listStaff()]);
  const monday = pickMondayMeeting(meetings, today);
  const mondayLabel = formatUsDate(upcomingMonday(today));
  const mondayDate = toInputDate(mondayLabel);
  const { upcoming, past } = splitMeetings(meetings.filter((meeting) => meeting.id !== monday?.id), today);
  const names = people.filter((person) => person.active).map((person) => person.name).join(", ");

  return (
    <>
      <PageHeader
        kicker="Mondays at 1:00 PM"
        icon={CalendarDays}
        title="Staff meetings"
        lede="Prayer, wins, the week ahead, ministry updates, and the decisions that become tasks."
      />
      <Flash error={query.error} notice={query.notice} />
      <p className="button-row" style={{ marginBottom: 16 }}>
        {isAdmin(staff) ? (
          <Link className="btn btn-primary" href="/meeting">Meeting mode</Link>
        ) : monday && monday.status !== "Done" ? (
          <Link className="btn btn-primary" href="/meeting">Follow along live</Link>
        ) : null}
      </p>
      <section className="card tone-meeting">
        <Heading icon={CalendarDays}>This Monday</Heading>
        <p className="hint">{formatFriendly(mondayLabel)}</p>
        {monday ? (
          <Link className="meeting-link" href={`/meetings/${monday.id}`}>
            <strong>{monday.title}</strong>
            <span>{formatFriendly(monday.date)} · {meetingLabel(monday, today)}</span>
          </Link>
        ) : isAdmin(staff) ? (
          <form action={createMeetingAction} className="stack-form">
            <input type="hidden" name="returnTo" value="/meetings" />
            <p className="hint">The agenda is not opened yet. Create it and the team can fill it in.</p>
            <label className="field">Date<input type="date" name="date" required defaultValue={mondayDate} /></label>
            <label className="field">Title<input name="title" required defaultValue="Weekly Staff Meeting" /></label>
            <label className="field">Attendees<textarea name="attendees" defaultValue={names} rows={3} /></label>
            <SubmitButton className="btn btn-primary">Open Monday&apos;s meeting</SubmitButton>
          </form>
        ) : (
          <p className="empty">The agenda is not opened yet. An admin will post it before Monday.</p>
        )}
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <Heading icon={CalendarDays}>All meetings</Heading>
        {upcoming.length > 0 ? (
          <>
            <h3 className="day-label">Later</h3>
            {upcoming.map((meeting) => (
              <Link key={meeting.id} className="meeting-link" href={`/meetings/${meeting.id}`}>
                <strong>{meeting.title || "Staff meeting"}</strong>
                <span>{formatFriendly(meeting.date)} · {meetingLabel(meeting, today)}</span>
              </Link>
            ))}
          </>
        ) : null}
        <h3 className="day-label">Past</h3>
        {past.length === 0 ? <p className="empty">No past meetings yet.</p> : past.map((meeting) => (
          <Link key={meeting.id} className="meeting-link" href={`/meetings/${meeting.id}`}>
            <strong>{meeting.title || "Staff meeting"}</strong>
            <span>{formatFriendly(meeting.date)} · {meetingLabel(meeting, today)}</span>
          </Link>
        ))}
        {isAdmin(staff) ? (
          <details>
            <summary>Add another meeting</summary>
            <form action={createMeetingAction} className="stack-form">
              <input type="hidden" name="returnTo" value="/meetings" />
              <label className="field">Date<input type="date" name="date" required /></label>
              <label className="field">Title<input name="title" required /></label>
              <label className="field">Attendees<textarea name="attendees" rows={3} /></label>
              <SubmitButton className="btn">Add meeting</SubmitButton>
            </form>
          </details>
        ) : null}
      </section>
    </>
  );
}
