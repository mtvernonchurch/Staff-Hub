import type { StaffChatNotifier } from "@/lib/chat/notifier";
import { createStaffChat } from "@/lib/chat/notifier";
import type { AgendaItem, HubStore, Meeting, StaffMember } from "@/lib/data/types";
import { isAdmin } from "@/lib/domain/access";
import {
  AGENDA_ENABLED_SETTING,
  AGENDA_SENT_SETTING,
  AGENDA_TIME_SETTING,
  agendaEnabled,
  agendaRequestDue,
  chicagoClock,
  formatAgendaTime,
  meetingForAgenda,
  parseAgendaTime,
} from "@/lib/domain/agenda";
import { addUtcDays, chicagoToday, formatUsDate, upcomingMonday } from "@/lib/domain/dates";
import { newId } from "@/lib/domain/ids";
import { DEFAULT_MEETING_TIME } from "@/lib/domain/meeting-time";
import { namesMatch } from "@/lib/domain/people";
import { HubError } from "@/lib/hub-error";
import { deliver } from "@/lib/notify/deliver";
import type { Notice } from "@/lib/notify/events";
import { meetingWhen } from "@/lib/domain/meeting-time";

type ActorDeps = { store: HubStore; actor: StaffMember; today?: Date };

function assertActive(actor: StaffMember) {
  if (!actor.active) throw new HubError("Your staff record is not active.");
}

function limit(value: string, max: number, label: string): string {
  const text = value.trim();
  if (text.length > max) throw new HubError(`${label} needs to be under ${max} characters.`);
  return text;
}

async function setting(store: HubStore, key: string): Promise<string> {
  const rows = await store.listSettings();
  return rows.find((row) => row.key === key)?.value ?? "";
}

/** The open meeting for an agenda item, or a new Monday meeting when none is posted. */
export async function ensureAgendaMeeting(store: HubStore, today: Date, openedBy: string): Promise<Meeting> {
  const existing = meetingForAgenda(await store.listMeetings(), today);
  if (existing) return existing;
  const monday = upcomingMonday(today);
  const mondayLabel = formatUsDate(monday);
  const meetings = await store.listMeetings();
  const mondayTaken = meetings.some((row) => row.date === mondayLabel && row.status.trim().toLowerCase() === "done");
  const date = mondayTaken ? addUtcDays(monday, 7) : monday;
  const people = (await store.listStaff()).filter((person) => person.active);
  const meeting: Meeting = {
    id: newId("mtg"),
    date: formatUsDate(date),
    time: DEFAULT_MEETING_TIME,
    title: "Weekly Staff Meeting",
    status: "Upcoming",
    attendees: people.map((person) => person.name).join(", "),
    notesBy: openedBy,
    prayer: "",
    wins: "",
    speaker: "",
    host: "",
    lookahead: "",
    care: "",
    notes: "",
  };
  await store.createMeeting(meeting);
  return meeting;
}

export async function addAgendaItem(
  deps: ActorDeps,
  input: { title: string; details: string; owner: string },
): Promise<AgendaItem> {
  assertActive(deps.actor);
  const title = limit(input.title, 200, "The agenda item");
  if (!title) throw new HubError("Give the agenda item a title.");
  const details = limit(input.details, 2000, "Details");
  const today = chicagoToday(deps.today ?? new Date());
  const people = (await deps.store.listStaff()).filter((person) => person.active);
  const requested = input.owner.trim() || deps.actor.name;
  const owner = people.find((person) => namesMatch(person.name, requested));
  if (!owner) throw new HubError("Choose someone on staff to bring this item.");
  const meeting = await ensureAgendaMeeting(deps.store, today, deps.actor.name);
  const item: AgendaItem = {
    id: newId("ag"),
    meetingId: meeting.id,
    title,
    details,
    owner: owner.name,
    notes: "",
    created: formatUsDate(today),
  };
  await deps.store.createAgendaItem(item);
  return item;
}

export async function saveAgendaNotes(deps: ActorDeps, id: string, notes: string): Promise<void> {
  assertActive(deps.actor);
  if (!isAdmin(deps.actor)) throw new HubError("Only an admin can take notes on an agenda item.");
  const existing = (await deps.store.listAgendaItems()).find((item) => item.id === id);
  if (!existing) throw new HubError("That agenda item is no longer on the list.");
  await deps.store.updateAgendaItem(id, { notes: limit(notes, 5000, "Notes") });
}

export async function saveAgendaSettings(store: HubStore, input: { enabled: boolean; time: string }): Promise<void> {
  const time = parseAgendaTime(input.time);
  await store.setSetting(AGENDA_ENABLED_SETTING, input.enabled ? "On" : "Off");
  await store.setSetting(AGENDA_TIME_SETTING, formatAgendaTime(time));
}

export type AgendaSendResult = { sent: boolean; people: number; reason?: string };

/**
 * Asks active staff for agenda items. The Monday cron calls this on the hour.
 * A second call for the same meeting does nothing. Pass `manual` for the
 * admin button, which does not wait for the clock.
 */
export async function sendAgendaRequests(
  store: HubStore,
  now: Date,
  chat: StaffChatNotifier = createStaffChat(),
  options: { manual?: boolean } = {},
): Promise<AgendaSendResult> {
  const enabled = agendaEnabled(await setting(store, AGENDA_ENABLED_SETTING));
  if (!enabled && !options.manual) return { sent: false, people: 0, reason: "Agenda requests are turned off." };
  const time = parseAgendaTime(await setting(store, AGENDA_TIME_SETTING));
  const clock = chicagoClock(now);
  if (!options.manual && !agendaRequestDue(clock, { enabled: true, sendHour: time.hour, sendMinute: time.minute, alreadySent: false })) {
    return { sent: false, people: 0, reason: "It is not time yet." };
  }
  const today = chicagoToday(now);
  const meeting = await ensureAgendaMeeting(store, today, "Staff Hub");
  const sentFor = await setting(store, AGENDA_SENT_SETTING);
  if (sentFor === meeting.id) return { sent: false, people: 0, reason: "Already sent for this meeting." };
  await store.setSetting(AGENDA_SENT_SETTING, meeting.id);
  const staff = (await store.listStaff()).filter((person) => person.active && person.email.trim());
  const when = meetingWhen(meeting);
  const notices: Notice[] = staff.map((person) => ({
    email: person.email.trim().toLowerCase(),
    name: person.name,
    title: "What should we cover at staff meeting?",
    body: `Staff meeting is ${when}. If you have something for the team, add it before we sit down. The button opens the form.`,
    path: "/meetings/agenda",
    tag: `agenda-${meeting.id}`,
  }));
  const report = await deliver(store, notices);
  try {
    await chat.notify({ type: "agenda.requested", meeting, when });
  } catch (error) {
    console.error("staff chat hook failed", error instanceof Error ? error.message : "unknown");
  }
  return { sent: true, people: report.previewed || report.emailed || notices.length };
}
