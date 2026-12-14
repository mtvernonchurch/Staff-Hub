import "server-only";
import { unstable_cache } from "next/cache";
import { getStore } from "@/lib/data";
import type { StaffMember } from "@/lib/data/types";
import { chicagoToday } from "@/lib/domain/dates";
import { LIVE_CACHE_SECONDS, toLiveMeeting, type LiveMeeting } from "@/lib/domain/meeting-live-view";
import { pickCurrentMeeting } from "@/lib/domain/meeting-time";

export type { LiveMeeting };

/** Saving anything in Meeting mode marks this stale, so followers see it on their next check. */
export const LIVE_MEETING_TAG = "meeting-live";

/**
 * This week's staff meeting as everyone on staff may see it. Followers share
 * this copy. It is read from the sheet at most every few seconds, and again
 * right after Meeting mode saves, so a room of phones does not run into
 * Google's limit on reads.
 */
export const loadLiveMeeting = unstable_cache(
  async (): Promise<LiveMeeting> => {
    const store = await getStore();
    const meeting = pickCurrentMeeting(await store.listMeetings(), chicagoToday());
    const checkedAt = new Date().toISOString();
    if (!meeting) return toLiveMeeting({ meeting: null, tasks: [], announcements: [], careNotes: [], agendaItems: [], checkedAt });
    const [tasks, announcements, careNotes, agendaItems] = await Promise.all([
      store.listActionItems(),
      store.listAnnouncements(),
      store.listCareNotes(),
      store.listAgendaItems(),
    ]);
    return toLiveMeeting({ meeting, tasks, announcements, careNotes, agendaItems, checkedAt });
  },
  ["meeting-live-v4"],
  { revalidate: LIVE_CACHE_SECONDS, tags: [LIVE_MEETING_TAG] },
);

/** The staff list for signing in a follower, kept for a minute so each check doesn't read the sheet. */
export const cachedStaffList = unstable_cache(
  async (): Promise<StaffMember[]> => (await getStore()).listStaff(),
  ["meeting-live-staff-v1"],
  { revalidate: 60 },
);
