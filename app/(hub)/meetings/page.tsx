import Link from "next/link";
import { createMeetingAction } from "@/app/(hub)/actions";
import { CalendarDays } from "lucide-react";
import { Heading } from "@/components/heading";
import { Flash, PageHeader } from "@/components/ui";
import { isAdmin } from "@/lib/domain/access";
import { chicagoToday, formatFriendly, formatUsDate, meetingLabel, splitMeetings, toInputDate, upcomingMonday } from "@/lib/domain/dates";
import { AgendaSettings } from "@/components/agenda-settings";
import { AGENDA_ENABLED_SETTING, AGENDA_SENT_SETTING, AGENDA_TIME_SETTING, agendaEnabled } from "@/lib/domain/agenda";
import { liveFollowStatus } from "@/lib/domain/meeting-live-view";
import { meetingWhen, pickCurrentMeeting } from "@/lib/domain/meeting-time";
import { MeetingWhenForm } from "@/components/meeting-when-form";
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
  const [meetings, people, settings] = await Promise.all([store.listMeetings(), store.listStaff(), store.listSettings()]);
  const monday = pickCurrentMeeting(meetings, today);
  const mondayLabel = formatUsDate(upcomingMonday(today));
  const mondayDate = toInputDate(mondayLabel);
  const { upcoming, past } = splitMeetings(meetings.filter((meeting) => meeting.id !== monday?.id), today);
  const names = people.filter((person) => person.active).map((person) => person.name).join(", ");
  const follow = monday ? liveFollowStatus(monday) : null;
  const sentId = settings.find((row) => row.key === AGENDA_SENT_SETTING)?.value ?? "";
  const sentMeeting = meetings.find((row) => row.id === sentId);

  return (
    <>
      <PageHeader
        kicker="Usually Mondays at 1:00 PM"
        icon={CalendarDays}
        title="Staff meetings"
        lede="Prayer, wins, the week ahead, ministry updates, and the decisions that become tasks."
      />
      <Flash error={query.error} notice={query.notice} />
      <p className="button-row" style={{ marginBottom: 16 }}>
        <Link className="btn" href="/meetings/agenda">Add an agenda item</Link>
        {isAdmin(staff) ? (
          <Link className="btn btn-primary" href="/meeting">Meeting mode</Link>
        ) : monday && monday.status !== "Done" ? (
          <Link className="btn btn-primary" href="/meeting">Follow along live</Link>
        ) : null}
      </p>
      <section className="card tone-meeting">
        <Heading icon={CalendarDays}>This week</Heading>
        {monday ? (
          <>
            <Link className="meeting-link" href={`/meetings/${monday.id}`}>
              <strong>{monday.title}</strong>
              <span>{meetingWhen(monday)} · {meetingLabel(monday, today)}</span>
            </Link>
            {follow?.live ? (
              <p className="live-badge">
                {follow.badge}
                {follow.recorder ? ` · ${follow.recorder}` : ""}
              </p>
            ) : null}
            {isAdmin(staff) ? <MeetingWhenForm meeting={monday} returnTo="/meetings" /> : null}
          </>
        ) : isAdmin(staff) ? (
          <form action={createMeetingAction} className="stack-form">
            <input type="hidden" name="returnTo" value="/meetings" />
            <p className="hint">The agenda is not opened yet. Create it and the team can fill it in.</p>
            <div className="pair-grid">
              <label className="field">Date<input type="date" name="date" required defaultValue={mondayDate} /></label>
              <label className="field">Time<input type="time" name="time" required step={300} defaultValue="13:00" /></label>
            </div>
            <label className="field">Title<input name="title" required defaultValue="Weekly Staff Meeting" /></label>
            <label className="field">Attendees<textarea name="attendees" defaultValue={names} rows={3} /></label>
            <SubmitButton className="btn btn-primary">Open this week&apos;s meeting</SubmitButton>
          </form>
        ) : (
          <p className="empty">This week&apos;s meeting isn&apos;t opened yet. An admin will post it before {formatFriendly(mondayLabel)}.</p>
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
                <span>{meetingWhen(meeting)} · {meetingLabel(meeting, today)}</span>
              </Link>
            ))}
          </>
        ) : null}
        <h3 className="day-label">Past</h3>
        {past.length === 0 ? <p className="empty">No past meetings yet.</p> : past.map((meeting) => (
          <Link key={meeting.id} className="meeting-link" href={`/meetings/${meeting.id}`}>
            <strong>{meeting.title || "Staff meeting"}</strong>
            <span>{meetingWhen(meeting)} · {meetingLabel(meeting, today)}</span>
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
      {isAdmin(staff) ? (
        <AgendaSettings
          enabled={agendaEnabled(settings.find((row) => row.key === AGENDA_ENABLED_SETTING)?.value)}
          time={settings.find((row) => row.key === AGENDA_TIME_SETTING)?.value ?? ""}
          sentLabel={sentMeeting ? meetingWhen(sentMeeting) : ""}
        />
      ) : null}
    </>
  );
}
