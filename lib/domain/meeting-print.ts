import type { ActionItem, AgendaItem, CareNote, Meeting, MinistryUpdate } from "@/lib/data/types";
import { careActionLabel } from "@/lib/domain/care";
import { parseSheetDate } from "@/lib/domain/dates";
import { meetingWhen } from "@/lib/domain/meeting-time";

export type MeetingPrintTask = {
  action: string;
  owner: string;
  due: string;
  status: string;
};

export type MeetingPrintCare = {
  label: string;
  assignee: string;
  details: string;
  done: boolean;
};

export type MeetingPrintUpdate = {
  ministry: string;
  body: string;
};

export type MeetingPrint = {
  title: string;
  when: string;
  attendees: string;
  recordedBy: string;
  prayer: string;
  wins: string;
  speaker: string;
  host: string;
  lookahead: string;
  notes: string;
  updates: MeetingPrintUpdate[];
  tasks: MeetingPrintTask[];
  agenda: { title: string; details: string; owner: string; notes: string }[];
  /** Empty unless the printout was asked to include care notes. */
  careUpdate: string;
  careNotes: MeetingPrintCare[];
};

/** A finished meeting, or any meeting already in the past archive, can be printed. */
export function isMeetingPrintable(meeting: { date: string; status?: string }, today: Date): boolean {
  if ((meeting.status ?? "").trim().toLowerCase() === "done") return true;
  const date = parseSheetDate(meeting.date);
  if (!date) return false;
  return date.getTime() < today.getTime();
}

/**
 * The paper copy of a meeting. Care notes stay off unless includeCare is set:
 * everyone on staff can read them in the hub, but a printed page is easy to
 * leave on a table.
 */
export function buildMeetingPrint(input: {
  meeting: Meeting;
  tasks: ActionItem[];
  careNotes: CareNote[];
  updates?: MinistryUpdate[];
  agenda?: AgendaItem[];
  includeCare: boolean;
}): MeetingPrint {
  const { meeting } = input;
  const careNotes = input.careNotes.filter((note) => note.meetingId === meeting.id);
  const careTasks = new Set(careNotes.map((note) => note.actionItemId).filter(Boolean));
  return {
    title: meeting.title.trim() || "Staff meeting",
    when: meetingWhen(meeting),
    attendees: meeting.attendees.trim(),
    recordedBy: meeting.notesBy.trim(),
    prayer: meeting.prayer.trim(),
    wins: meeting.wins.trim(),
    speaker: meeting.speaker.trim(),
    host: meeting.host.trim(),
    lookahead: meeting.lookahead.trim(),
    notes: meeting.notes.trim(),
    updates: (input.updates ?? [])
      .filter((row) => row.meetingId === meeting.id)
      .map((row) => ({
        ministry: row.ministry.trim(),
        body: [row.update, row.comingUp ? `Coming up: ${row.comingUp}` : "", row.need ? `Need from the team: ${row.need}` : ""]
          .map((part) => part.trim())
          .filter(Boolean)
          .join("\n"),
      }))
      .filter((row) => row.ministry || row.body),
    agenda: (input.agenda ?? [])
      .filter((item) => item.meetingId === meeting.id)
      .map((item) => ({ title: item.title.trim(), details: item.details.trim(), owner: item.owner.trim(), notes: item.notes.trim() })),
    tasks: input.tasks
      .filter((item) => item.meetingId === meeting.id && !careTasks.has(item.id))
      .map((item) => ({ action: item.action.trim(), owner: item.owner.trim(), due: item.due.trim(), status: item.status.trim() })),
    careUpdate: input.includeCare ? meeting.care.trim() : "",
    careNotes: input.includeCare
      ? careNotes.map((note) => ({
          label: `${careActionLabel(note)} for ${note.person}`.trim(),
          assignee: note.assignee.trim(),
          details: note.details.trim(),
          done: note.done,
        }))
      : [],
  };
}
