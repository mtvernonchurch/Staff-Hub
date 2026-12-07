import { Bell, CalendarDays, Check, GitBranch, Inbox, Megaphone, SquareCheck, type LucideIcon } from "lucide-react";
import { setActionStatusAction } from "@/app/(hub)/actions";
import Link from "next/link";
import { MinistryBudgetCard } from "@/components/budget-card";
import { Heading } from "@/components/heading";
import { HomeAnnouncements } from "@/components/home-announcements";
import { ActionItemForm } from "@/components/records";
import { SubmitButton } from "@/components/submit-button";
import { StaffPinBoard } from "@/components/staff-pins";
import { UpcomingEventsCard } from "@/components/upcoming-events";
import { StatusChip } from "@/components/status-chip";
import { Empty } from "@/components/ui";
import { RecentAttendanceCard } from "@/components/recent-attendance";
import { WorkflowList } from "@/components/workflow-list";
import { monthKey } from "@/lib/budgets/access";
import { loadBudgetView } from "@/lib/budgets/view";
import { isAdmin } from "@/lib/domain/access";
import { addUtcDays, formatFriendly, formatUsDate, isOverdue, parseSheetDate, sameDay } from "@/lib/domain/dates";
import { normalizeEmail } from "@/lib/domain/people";
import { KIND_LABEL, deskRows } from "@/lib/domain/request-desk";
import { announcementsForMeeting, myOpenItems, thisWeekMeeting } from "@/lib/domain/view";
import type { HubStore, StaffMember } from "@/lib/data/types";
import { loadHomeCalendar, loadRecentAttendance } from "@/lib/pco/load";
import { loadMyWorkflows } from "@/lib/workflows/source";
import { awayApprover } from "@/lib/services/desk";

export function Pending({ title }: { title: string }) {
  return (
    <section className="card" aria-busy="true">
      <p className="hint">Loading {title}</p>
    </section>
  );
}

export async function HomePins({ store, actor, today }: { store: HubStore; actor: StaffMember; today: Date }) {
  const [pins, acks] = await Promise.all([store.listStaffPins(), store.listStaffPinAcks()]);
  return <StaffPinBoard pins={pins} acks={acks} actor={actor} today={today} returnTo="/" />;
}

export async function HomeAnnouncementsSection({ store, today }: { store: HubStore; today: Date }) {
  const [meetings, announcements] = await Promise.all([store.listMeetings(), store.listAnnouncements()]);
  const weekMeeting = thisWeekMeeting(meetings, today);
  const weekNews = weekMeeting ? announcementsForMeeting(announcements, weekMeeting) : [];
  const monday = weekMeeting ? parseSheetDate(weekMeeting.date) : null;
  const short = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric" });
  const range = monday ? `${short.format(monday)}–${short.format(addUtcDays(monday, 6))}` : "";
  return (
    <section className="card">
      <div className="card-head">
        <Heading icon={Megaphone}>{range ? `Announcements for ${range}` : "Announcements"}</Heading>
        <Link href="/this-week">Calendar</Link>
      </div>
      {weekMeeting ? <p className="hint">From the {formatFriendly(weekMeeting.date)} staff meeting.</p> : null}
      <HomeAnnouncements rows={weekNews} />
    </section>
  );
}

/** How many to show on Home before "See all". The Tasks page has the full list, with Start and Edit. */
const HOME_TASKS = 6;

/** Your open tasks as a checklist: tap the box to mark one done. */
export async function HomeTasks({ store, actor, today }: { store: HubStore; actor: StaffMember; today: Date }) {
  const [items, meetings, people] = await Promise.all([store.listActionItems(), store.listMeetings(), store.listStaff()]);
  const open = myOpenItems(items, actor.name, today);
  const todayLabel = formatUsDate(today);
  const shown = open.slice(0, HOME_TASKS);
  return (
    <section className="card home-tasks" aria-labelledby="home-tasks-title">
      <div className="card-head">
        <div>
          <h2 id="home-tasks-title">Your tasks</h2>
          <p className="hint">{open.length === 0 ? "All done" : open.length === 1 ? "1 left" : `${open.length} left`}</p>
        </div>
        <Link href="/action-items">View all</Link>
      </div>
      {open.length === 0 ? <p className="empty">Nothing on your list right now.</p> : (
        <ul className="tick-list">
          {shown.map((item) => {
            const overdue = isOverdue(item.due, item.status, today);
            const dueToday = !overdue && sameDay(item.due, todayLabel);
            const meta = [
              item.ministry,
              item.due ? `Due ${formatFriendly(item.due)}` : "No due date",
              item.status === "In progress" ? "In progress" : "",
            ].filter(Boolean).join(" · ");
            return (
              <li key={item.id} className="tick-row">
                <form action={setActionStatusAction}>
                  <input type="hidden" name="returnTo" value="/" />
                  <input type="hidden" name="id" value={item.id} />
                  <input type="hidden" name="status" value="Done" />
                  <SubmitButton
                    className="tick-box"
                    aria-label={`Mark done: ${item.action}`}
                    pendingLabel={<span className="box is-checked"><Check aria-hidden size={16} strokeWidth={3} /></span>}
                  >
                    <span className="box" />
                  </SubmitButton>
                </form>
                <div className="tick-text">
                  <p className="tick-title">{item.action}</p>
                  <p className="tick-meta">{meta}</p>
                </div>
                {overdue ? <span className="chip chip-overdue">Overdue</span> : dueToday ? <span className="chip chip-today">Today</span> : null}
              </li>
            );
          })}
        </ul>
      )}
      {open.length > shown.length ? <p className="hint"><Link href="/action-items">See all {open.length} tasks</Link></p> : null}
      <details>
        <summary>Add a task</summary>
        <ActionItemForm actor={actor} staff={people} meetings={meetings} returnTo="/" />
      </details>
    </section>
  );
}

function Tile({ href, icon: Icon, value, label, note, tone }: { href: string; icon: LucideIcon; value: string; label: string; note?: string; tone: "mint" | "sand" | "sky" }) {
  return (
    <Link className="stat-tile" href={href}>
      <span className={`stat-icon stat-${tone}`} aria-hidden><Icon size={19} strokeWidth={2} /></span>
      <span className="stat-words">
        <strong className="stat-value">{value}</strong>
        <span className="stat-label">{label}</span>
        {note ? <span className="stat-note">{note}</span> : null}
      </span>
    </Link>
  );
}

/** Three numbers at the top of Home: requests waiting on you, your open tasks, and today's events. */
export async function HomeTiles({ store, actor, today }: { store: HubStore; actor: StaffMember; today: Date }) {
  const [requests, graphics, away, items, approver, calendar] = await Promise.all([
    store.listRequests(),
    store.listGraphicsRequests(),
    store.listTimeAway(),
    store.listActionItems(),
    awayApprover({ store }),
    loadHomeCalendar(today),
  ]);
  const waiting = deskRows(requests, graphics, away, today, { awayApprover: approver }).filter((row) => row.waitingOn(actor)).length;
  const open = myOpenItems(items, actor.name, today);
  const overdue = open.filter((item) => isOverdue(item.due, item.status, today)).length;
  const todayLabel = formatUsDate(today);
  const events = calendar.ok ? calendar.data.filter((event) => event.day === todayLabel).length : null;
  return (
    <section className="stat-tiles" aria-label="At a glance">
      <Tile href="/requests" icon={Inbox} value={String(waiting)} label="Need you" tone="mint" />
      <Tile href="/action-items" icon={SquareCheck} value={String(open.length)} label="Open tasks" note={overdue ? `${overdue} overdue` : undefined} tone="sand" />
      <Tile href="/this-week" icon={CalendarDays} value={events === null ? "–" : String(events)} label="Events today" tone="sky" />
    </section>
  );
}

export async function HomeCalendarSection({ today }: { today: Date }) {
  const upcoming = await loadHomeCalendar(today);
  if (!upcoming.ok) return <p className="banner banner-error" role="alert">{upcoming.message}</p>;
  return <UpcomingEventsCard events={upcoming.data} sample={upcoming.sample} heading="Coming up" moreHref="/upcoming" />;
}

export async function HomeWorkflows({ email }: { email: string }) {
  const workflows = await loadMyWorkflows(email);
  return (
    <section className="card">
      <div className="card-head">
        <Heading icon={GitBranch}>Planning Center workflows</Heading>
        <span className="hint">Assigned to you</span>
      </div>
      {workflows.ok ? (
        workflows.cards.length === 0 ? <Empty>No workflow cards are assigned to you.</Empty> : <WorkflowList cards={workflows.cards} />
      ) : <p className="banner banner-error">{workflows.message}</p>}
    </section>
  );
}

export async function HomeCheckIns({ today }: { today: Date }) {
  const checkIns = await loadRecentAttendance(today);
  if (!checkIns.ok) return <p className="banner banner-error" role="alert">{checkIns.message}</p>;
  return <RecentAttendanceCard attendance={checkIns.data} sample={checkIns.sample} today={today} />;
}

export async function HomeBudgets({ store, actor, today }: { store: HubStore; actor: StaffMember; today: Date }) {
  const budgets = await loadBudgetView(actor, store, monthKey(today));
  if (!budgets.ok) return <p className="banner banner-error">{budgets.message}</p>;
  return <MinistryBudgetCard rows={budgets.ministries} today={today} sample={budgets.sample} admin={isAdmin(actor)} />;
}

/**
 * The first thing on Home: what is waiting on you right now, and the way to
 * ask for something. Requests of every kind, plus how many tasks are overdue.
 */
export async function HomeNeedsYou({ store, actor, today }: { store: HubStore; actor: StaffMember; today: Date }) {
  const [requests, graphics, away, prefs, approver] = await Promise.all([
    store.listRequests(),
    store.listGraphicsRequests(),
    store.listTimeAway(),
    store.listNotificationPrefs(),
    awayApprover({ store }),
  ]);
  const waiting = deskRows(requests, graphics, away, today, { awayApprover: approver }).filter((row) => row.waitingOn(actor));
  const alertsSet = prefs.some((row) => row.email === normalizeEmail(actor.email));
  const shown = waiting.slice(0, 4);
  // The tiles already say how many tasks are open and overdue. This card only shows when a request is waiting on you.
  if (waiting.length === 0) {
    return alertsSet ? null : (
      <Link className="alerts-nudge" href="/notifications">
        <Bell aria-hidden size={16} />
        <span><strong>Turn on alerts</strong> so requests and tasks reach you by email or on your phone.</span>
      </Link>
    );
  }
  return (
    <section className="card needs-you" aria-labelledby="needs-you-title">
      <div className="card-head">
        <h2 id="needs-you-title" className="with-icon">
          <Inbox aria-hidden size={18} strokeWidth={2} />
          <span>Needs you</span>
        </h2>
        <Link href="/requests">All requests</Link>
      </div>
      {shown.map((row) => (
        <Link key={`${row.kind}-${row.id}`} href={row.href} className="meeting-link desk-row">
          <span className="desk-row-top">
            <strong>{row.title}</strong>
            <StatusChip status={row.status} />
          </span>
          <span>
            {KIND_LABEL[row.kind]} · {row.requestedBy}
            {row.when ? ` · ${row.when}` : ""}
            {row.shortNotice ? " · short notice" : ""}
          </span>
        </Link>
      ))}
      {waiting.length > shown.length ? (
        <Link className="meeting-link" href="/requests">See all {waiting.length} requests waiting on you</Link>
      ) : null}
      {!alertsSet ? (
        <Link className="alerts-nudge" href="/notifications">
          <Bell aria-hidden size={16} />
          <span><strong>Turn on alerts</strong> so requests and tasks reach you by email or on your phone.</span>
        </Link>
      ) : null}
    </section>
  );
}
