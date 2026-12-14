import Link from "next/link";
import { Suspense } from "react";
import { Calendar, CalendarDays, Megaphone } from "lucide-react";
import { Pending } from "@/app/(hub)/home-sections";
import { WeekEvents } from "@/components/calendar-board";
import { CalendarCheckBoard } from "@/components/calendar-check";
import { Heading } from "@/components/heading";
import { HomeAnnouncements } from "@/components/home-announcements";
import { MonthCalendar } from "@/components/month-calendar";
import { PageHeader } from "@/components/ui";
import { awayDayItems, pcoDayItems, sheetDayItems, withoutRepeats } from "@/lib/calendar/items";
import { sheetCalendarSource } from "@/lib/calendar/source";
import { isAdmin } from "@/lib/domain/access";
import { eventsInMonth, eventsInWeek, mondayWeek } from "@/lib/domain/calendar";
import { addUtcDays, chicagoToday, formatFriendly, formatUsDate } from "@/lib/domain/dates";
import { awayBetween } from "@/lib/domain/desk";
import { meetingWhen } from "@/lib/domain/meeting-time";
import { announcementsForMeeting, thisWeekMeeting } from "@/lib/domain/view";
import { loadMonthCalendar } from "@/lib/pco/load";
import { requireStaff } from "@/lib/session";
import type { CalendarEvent, TimeAway } from "@/lib/data/types";

export const metadata = { title: "Calendar" };

export default async function ThisWeekPage() {
  const { staff, store } = await requireStaff();
  const today = chicagoToday();
  const todayLabel = formatUsDate(today);
  const week = mondayWeek(today);
  const [meetings, announcements, people, ministries, calendarEvents, calendarChecks, away] = await Promise.all([
    store.listMeetings(),
    store.listAnnouncements(),
    store.listStaff(),
    store.listMinistries(),
    sheetCalendarSource(store).listEvents(),
    store.listCalendarChecks(),
    store.listTimeAway(),
  ]);
  const outThisWeek = awayBetween(away, week.start, week.end);
  const meeting = thisWeekMeeting(meetings, today);
  const weekNews = meeting ? announcementsForMeeting(announcements, meeting) : [];

  return (
    <>
      <PageHeader
        kicker="Church calendar"
        icon={CalendarDays}
        title="Calendar"
        lede="This week, this month, and where each event is being promoted."
      />
      <p className="hint">
        <Link href="/checklist">Sunday checklist</Link>
        {isAdmin(staff) ? <> · <Link href="/announcements">Edit announcements</Link></> : null}
      </p>
      <nav className="jump-row" aria-label="Calendar sections">
        <a href="#this-week">This Week</a>
        <a href="#this-month">This Month</a>
        <a href="#communications">Communications Calendar</a>
      </nav>
      <div className="stack">
        <section className="card section-anchor" id="this-week">
          <Heading icon={CalendarDays}>This Week</Heading>
          <p className="hint">
            {formatFriendly(formatUsDate(week.start))} – {formatFriendly(formatUsDate(week.end))}
            {" · "}
            <Link href="/meetings/agenda">Add an agenda item</Link>
            {meeting ? <> for {meetingWhen(meeting)}</> : null}
          </p>
          <WeekEvents events={eventsInWeek(calendarEvents, week)} />
          <OutThisWeek rows={outThisWeek} />
          <HomeAnnouncements rows={weekNews} />
        </section>
        <Suspense fallback={<Pending title="this month" />}>
          <MonthSection today={today} todayLabel={todayLabel} sheetEvents={eventsInMonth(calendarEvents, today)} away={away} />
        </Suspense>
        <section className="card section-anchor" id="communications">
          <Heading icon={Megaphone}>Communications Calendar</Heading>
          <CalendarCheckBoard
            events={calendarEvents}
            checks={calendarChecks}
            todayLabel={todayLabel}
            editable={false}
            staff={people}
            ministries={ministries}
          />
        </section>
      </div>
    </>
  );
}

/** Staff with approved time away this week. Who and when, not why. */
function OutThisWeek({ rows }: { rows: TimeAway[] }) {
  if (rows.length === 0) return null;
  return (
    <div className="out-this-week">
      <h3 className="day-label">Out this week</h3>
      <ul className="plain-list">
        {rows.map((row) => (
          <li key={row.id}>
            <strong>{row.requestedBy}</strong>{" "}
            {formatFriendly(row.start)}{row.end && row.end !== row.start ? ` – ${formatFriendly(row.end)}` : ""}
            {row.halfDay ? " (half day)" : ""}
            {row.coverage ? ` · ${row.coverage} is covering` : ""}
          </li>
        ))}
      </ul>
    </div>
  );
}

async function MonthSection({ today, todayLabel, sheetEvents, away }: { today: Date; todayLabel: string; sheetEvents: CalendarEvent[]; away: TimeAway[] }) {
  const loaded = await loadMonthCalendar(today);
  const pcoItems = loaded.ok ? pcoDayItems(loaded.data) : [];
  const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  const monthEnd = addUtcDays(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1)), -1);
  const items = [...withoutRepeats(sheetDayItems(sheetEvents), pcoItems), ...pcoItems, ...awayDayItems(away, monthStart, monthEnd)];
  return (
    <section className="card section-anchor" id="this-month">
      <div className="card-head">
        <Heading icon={Calendar}>This Month</Heading>
        {loaded.ok && loaded.sample ? <span className="sample-chip">Sample</span> : null}
      </div>
      <p className="hint">Events from Planning Center with their rooms, Groups meetings, and approved time away. Choose a day to see the time and the room.</p>
      {loaded.ok && loaded.warning ? <p className="banner banner-error" role="alert">{loaded.warning}</p> : null}
      {loaded.ok ? null : <p className="banner banner-error" role="alert">{loaded.message} The church calendar is still shown.</p>}
      <MonthCalendar items={items} todayLabel={todayLabel} />
    </section>
  );
}
