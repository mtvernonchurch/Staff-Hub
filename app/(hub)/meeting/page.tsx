import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { LastSundayCard } from "@/components/recent-attendance";
import { MeetingMode } from "@/components/meeting-mode";
import { MeetingLive } from "@/components/meeting-live";
import { MeetingWhenForm } from "@/components/meeting-when-form";
import { meetingWhen } from "@/lib/domain/meeting-time";
import { loadLiveMeeting } from "@/lib/meeting/live";
import { PageHeader } from "@/components/ui";
import { isAdmin } from "@/lib/domain/access";
import { sheetCalendarSource } from "@/lib/calendar/source";
import { chicagoToday, formatUsDate } from "@/lib/domain/dates";
import { isFrameworkError } from "@/lib/framework";
import { HubError } from "@/lib/hub-error";
import { requireStaff } from "@/lib/session";
import { ensureCurrentMeeting } from "@/lib/services/hub";
import { loadRecentAttendance } from "@/lib/pco/load";

export const metadata = { title: "Meeting mode" };

export default async function MeetingModePage() {
  const { staff, store } = await requireStaff();
  if (!isAdmin(staff)) {
    // Everyone else follows along: the same meeting, read-only, updating on its own.
    return (
      <>
        <PageHeader
          kicker="This week's staff meeting"
          icon={ClipboardList}
          title="Staff meeting"
          lede="Follow along as the notes are taken. This page updates on its own every few seconds."
        />
        <p className="hint"><Link href="/meetings">All meetings</Link></p>
        <MeetingLive initial={await loadLiveMeeting()} />
      </>
    );
  }
  let meeting;
  try {
    meeting = await ensureCurrentMeeting({ store, actor: staff });
  } catch (error) {
    if (isFrameworkError(error)) throw error;
    const message = error instanceof HubError ? error.message : "Meeting mode could not open this week's staff meeting.";
    return <p className="banner banner-error" role="alert">{message}</p>;
  }
  const today = chicagoToday();
  const [itemList, announcementList, care, agendaList, peopleList, ministryList, calendar, checks, sunday] = await Promise.all([
    loadList(() => store.listActionItems(), "action items"),
    loadList(() => store.listAnnouncements(), "announcements"),
    loadList(() => store.listCareNotes(), "care notes"),
    loadList(() => store.listAgendaItems(), "agenda items"),
    loadList(() => store.listStaff(), "the staff list"),
    loadList(() => store.listMinistries(), "ministries"),
    loadList(() => sheetCalendarSource(store).listEvents(), "the calendar"),
    loadList(() => store.listCalendarChecks(), "calendar checks"),
    loadRecentAttendance(today),
  ]);
  const items = itemList.rows;
  const announcements = announcementList.rows;
  const people = peopleList.rows;
  const careNotes = care.rows;
  const ministries = ministryList.rows;
  const calendarEvents = calendar.rows;
  const calendarChecks = checks.rows;
  const notices = [itemList.error, announcementList.error, care.error, agendaList.error, peopleList.error, ministryList.error, calendar.error, checks.error, sunday.ok ? "" : sunday.message].filter(Boolean);
  const meetingNotes = careNotes.filter((note) => note.meetingId === meeting.id);
  const linked = new Set(meetingNotes.map((note) => note.actionItemId).filter(Boolean));

  return (
    <>
      <PageHeader
        kicker={meetingWhen(meeting)}
        icon={ClipboardList}
        title="Staff meeting"
        lede="Live notes. Everything here saves as you go, and the staff can follow along on their own phones under Meetings."
      />
      <p className="hint"><Link href="/meetings">All meetings</Link></p>
      <MeetingWhenForm meeting={meeting} returnTo="/meeting" />
      {notices.map((notice) => <p key={notice} className="banner banner-error" role="alert">{notice}</p>)}
      {sunday.ok ? <LastSundayCard attendance={sunday.data} sample={sunday.sample} /> : null}
      <MeetingMode
        meeting={meeting}
        initialItems={items.filter((item) => item.meetingId === meeting.id && !linked.has(item.id))}
        initialAnnouncements={announcements.filter((row) => row.meetingId === meeting.id)}
        initialCareNotes={meetingNotes}
        initialAgenda={agendaList.rows.filter((item) => item.meetingId === meeting.id)}
        staff={people}
        ministries={ministries}
        calendarEvents={calendarEvents}
        calendarChecks={calendarChecks}
        todayLabel={formatUsDate(today)}
      />
    </>
  );
}

async function loadList<T>(work: () => Promise<T[]>, label: string): Promise<{ rows: T[]; error: string }> {
  try {
    return { rows: await work(), error: "" };
  } catch (error) {
    if (isFrameworkError(error)) throw error;
    return {
      rows: [] as T[],
      error: error instanceof HubError ? error.message : `Could not load ${label}.`,
    };
  }
}
