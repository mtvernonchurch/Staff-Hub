import type { ActionItem, AgendaItem, Announcement, CareNote, Meeting } from "@/lib/data/types";
import { careActionLabel } from "@/lib/domain/care";

/** How often an open follow-along page asks for new notes. */
export const LIVE_POLL_MS = 8_000;

/**
 * Followers share one cached copy of the meeting. It is refreshed at least this
 * often, and right away when Meeting mode saves, so a room of phones does not
 * each read the sheet.
 */
export const LIVE_CACHE_SECONDS = 5;

export type LiveMeeting = {
  meeting: {
    id: string;
    title: string;
    date: string;
    time: string;
    status: string;
    attendees: string;
    notesBy: string;
    prayer: string;
    wins: string;
    speaker: string;
    host: string;
    lookahead: string;
    care: string;
    notes: string;
  } | null;
  tasks: { id: string; action: string; owner: string; due: string; status: string }[];
  announcements: { id: string; event: string; ministry: string; date: string; channels: string }[];
  /** Care notes are written for everyone on staff to see: a name and the practical help. */
  care: { id: string; person: string; action: string; assignee: string; done: boolean }[];
  agenda: { id: string; title: string; details: string; owner: string; notes: string }[];
  /** When this copy was read from the sheet. */
  checkedAt: string;
};

/** The small Live line, plus who last saved notes, while the meeting is still open. */
export function liveFollowStatus(meeting: { status: string; notesBy: string } | null): { live: boolean; badge: string; recorder: string } {
  if (!meeting || meeting.status.trim().toLowerCase() === "done") {
    return { live: false, badge: "Meeting finished", recorder: "" };
  }
  const name = meeting.notesBy.trim();
  return { live: true, badge: "Live", recorder: name ? `${name} is recording` : "" };
}

/** This week's meeting as a follower may see it. Care-note tasks stay with the care notes. */
export function toLiveMeeting(input: {
  meeting: Meeting | null;
  tasks: ActionItem[];
  announcements: Announcement[];
  careNotes: CareNote[];
  agendaItems?: AgendaItem[];
  checkedAt: string;
}): LiveMeeting {
  const { meeting } = input;
  if (!meeting) return { meeting: null, tasks: [], announcements: [], care: [], agenda: [], checkedAt: input.checkedAt };
  const care = input.careNotes.filter((note) => note.meetingId === meeting.id);
  const careTasks = new Set(care.map((note) => note.actionItemId).filter(Boolean));
  return {
    meeting: {
      id: meeting.id,
      title: meeting.title,
      date: meeting.date,
      time: meeting.time ?? "",
      status: meeting.status,
      attendees: meeting.attendees,
      notesBy: meeting.notesBy,
      prayer: meeting.prayer,
      wins: meeting.wins,
      speaker: meeting.speaker,
      host: meeting.host,
      lookahead: meeting.lookahead,
      care: meeting.care,
      notes: meeting.notes,
    },
    tasks: input.tasks
      .filter((item) => item.meetingId === meeting.id && !careTasks.has(item.id))
      .map((item) => ({ id: item.id, action: item.action, owner: item.owner, due: item.due, status: item.status })),
    announcements: input.announcements
      .filter((row) => row.meetingId === meeting.id)
      .map((row) => ({ id: row.id, event: row.event, ministry: row.ministry, date: row.date, channels: row.channels })),
    care: care.map((note) => ({ id: note.id, person: note.person, action: careActionLabel(note), assignee: note.assignee, done: note.done })),
    agenda: (input.agendaItems ?? [])
      .filter((item) => item.meetingId === meeting.id)
      .map((item) => ({ id: item.id, title: item.title, details: item.details, owner: item.owner, notes: item.notes })),
    checkedAt: input.checkedAt,
  };
}
