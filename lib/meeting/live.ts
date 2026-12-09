import "server-only";
import { unstable_cache } from "next/cache";
import { getStore } from "@/lib/data";
import type { StaffMember } from "@/lib/data/types";
import { careActionLabel } from "@/lib/domain/care";
import { chicagoToday } from "@/lib/domain/dates";
import { pickCurrentMeeting } from "@/lib/domain/meeting-time";

/** Saving anything in Meeting mode marks this stale, so followers see it on their next check. */
export const LIVE_MEETING_TAG = "meeting-live";

export type LiveMeeting = {
  meeting: {
    id: string;
    title: string;
    date: string;
    time: string;
    status: string;
    prayer: string;
    wins: string;
    speaker: string;
    host: string;
    notes: string;
  } | null;
  tasks: { id: string; action: string; owner: string; due: string; status: string }[];
  announcements: { id: string; event: string; ministry: string; date: string; channels: string }[];
  /** Care notes are written for everyone on staff to see: a name and the practical help. */
  care: { id: string; person: string; action: string; assignee: string; done: boolean }[];
  /** When this copy was read from the sheet. */
  checkedAt: string;
};

/**
 * This week's staff meeting as everyone on staff may see it: the text, its tasks
 * and its announcements. Care notes stay out. It's shared by everyone following
 * along and read from the sheet at most every few seconds, so a room of phones
 * checking in doesn't run into Google's limit on reads.
 */
export const loadLiveMeeting = unstable_cache(
  async (): Promise<LiveMeeting> => {
    const store = await getStore();
    const meeting = pickCurrentMeeting(await store.listMeetings(), chicagoToday());
    if (!meeting) return { meeting: null, tasks: [], announcements: [], care: [], checkedAt: new Date().toISOString() };
    const [items, announcements, careNotes] = await Promise.all([store.listActionItems(), store.listAnnouncements(), store.listCareNotes()]);
    const care = careNotes.filter((note) => note.meetingId === meeting.id);
    // A care note's task shows with the care note, as in Meeting mode, not twice.
    const careTasks = new Set(care.map((note) => note.actionItemId).filter(Boolean));
    return {
      meeting: {
        id: meeting.id,
        title: meeting.title,
        date: meeting.date,
        time: meeting.time ?? "",
        status: meeting.status,
        prayer: meeting.prayer,
        wins: meeting.wins,
        speaker: meeting.speaker,
        host: meeting.host,
        notes: meeting.notes,
      },
      tasks: items
        .filter((item) => item.meetingId === meeting.id && !careTasks.has(item.id))
        .map((item) => ({ id: item.id, action: item.action, owner: item.owner, due: item.due, status: item.status })),
      announcements: announcements
        .filter((row) => row.meetingId === meeting.id)
        .map((row) => ({ id: row.id, event: row.event, ministry: row.ministry, date: row.date, channels: row.channels })),
      care: care.map((note) => ({ id: note.id, person: note.person, action: careActionLabel(note), assignee: note.assignee, done: note.done })),
      checkedAt: new Date().toISOString(),
    };
  },
  ["meeting-live-v2"],
  { revalidate: 5, tags: [LIVE_MEETING_TAG] },
);

/** The staff list for signing in a follower, kept for a minute so each check doesn't read the sheet. */
export const cachedStaffList = unstable_cache(
  async (): Promise<StaffMember[]> => (await getStore()).listStaff(),
  ["meeting-live-staff-v1"],
  { revalidate: 60 },
);
