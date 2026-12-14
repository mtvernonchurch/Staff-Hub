"use server";

import { revalidateTag } from "next/cache";
import { isAdmin } from "@/lib/domain/access";
import { LIVE_MEETING_TAG } from "@/lib/meeting/live";
import { isFrameworkError } from "@/lib/framework";
import { HubError } from "@/lib/hub-error";
import { requireStaff } from "@/lib/session";
import { announcementFromForm } from "@/lib/graphics/announcement-form";
import {
  createActionItem,
  createAnnouncement,
  createCareNote,
  deleteActionItem,
  deleteAnnouncement,
  deleteCareNote,
  finishMeeting,
  updateActionItem,
  updateAnnouncement,
  updateCareNote,
  updateMeeting,
} from "@/lib/services/hub";
import type { ActionItem, Announcement, CalendarCheck, CalendarEvent, CareNote, Meeting } from "@/lib/data/types";
import { createCalendarEvent, saveCalendarCheck, updateCalendarEvent } from "@/lib/services/calendar";
import { saveAgendaNotes } from "@/lib/services/agenda";

export type LiveResult<T> = { ok: true; data: T } | { ok: false; error: string };

async function asAdmin<T>(work: (deps: { store: Awaited<ReturnType<typeof requireStaff>>["store"]; actor: Awaited<ReturnType<typeof requireStaff>>["staff"] }) => Promise<T>): Promise<LiveResult<T>> {
  try {
    const { staff, store } = await requireStaff();
    if (!isAdmin(staff)) return { ok: false, error: "Only an admin can run the staff meeting." };
    const data = await work({ store, actor: staff });
    // Staff following along get the change on their next check, not a few seconds later.
    revalidateTag(LIVE_MEETING_TAG, { expire: 0 });
    return { ok: true, data };
  } catch (error) {
    if (isFrameworkError(error)) throw error;
    const message = error instanceof HubError ? error.message : "Something went wrong. Please try again.";
    if (!(error instanceof HubError)) console.error(error instanceof Error ? error.message : error);
    return { ok: false, error: message };
  }
}

export async function saveMeetingText(
  id: string,
  fields: { prayer?: string; wins?: string; speaker?: string; host?: string; notes?: string },
): Promise<LiveResult<boolean>> {
  return asAdmin(async (deps) => {
    await updateMeeting(deps, id, fields);
    return true;
  });
}

export async function addLiveAction(input: {
  meetingId: string;
  action: string;
  owner: string;
  due: string;
  ministry: string;
}): Promise<LiveResult<ActionItem>> {
  return asAdmin((deps) =>
    createActionItem(deps, {
      action: input.action,
      owner: input.owner,
      due: input.due,
      meetingId: input.meetingId,
      update: "",
      ministry: input.ministry,
    }),
  );
}

export async function editLiveAction(
  id: string,
  input: { action: string; owner: string; due: string; ministry: string },
): Promise<LiveResult<boolean>> {
  return asAdmin(async (deps) => {
    await updateActionItem(deps, id, input);
    return true;
  });
}

export async function removeLiveAction(id: string): Promise<LiveResult<boolean>> {
  return asAdmin(async (deps) => {
    await deleteActionItem(deps, id);
    return true;
  });
}

/** Adds an announcement from Meeting mode. The form sends a graphic too, so it comes as form data. */
export async function addLiveAnnouncement(formData: FormData): Promise<LiveResult<Announcement>> {
  return asAdmin((deps) => createAnnouncement(deps, announcementFromForm(formData, deps.store)));
}

/** Changes an announcement's channels from Meeting mode. A full channel says so and changes nothing. */
export async function editLiveAnnouncement(id: string, input: { channels: string }): Promise<LiveResult<boolean>> {
  return asAdmin(async (deps) => {
    await updateAnnouncement(deps, id, { channels: input.channels });
    return true;
  });
}

export async function removeLiveAnnouncement(id: string): Promise<LiveResult<boolean>> {
  return asAdmin(async (deps) => {
    await deleteAnnouncement(deps, id);
    return true;
  });
}

export async function addLiveCareNote(input: {
  meetingId: string;
  person: string;
  action: string;
  custom: string;
  details: string;
  assignee: string;
}): Promise<LiveResult<CareNote>> {
  return asAdmin((deps) => createCareNote(deps, input));
}

export async function editLiveCareNote(
  id: string,
  input: { person: string; action: string; custom: string; details: string; assignee: string; done: boolean },
): Promise<LiveResult<CareNote>> {
  return asAdmin((deps) => updateCareNote(deps, id, input));
}

export async function removeLiveCareNote(id: string): Promise<LiveResult<boolean>> {
  return asAdmin(async (deps) => {
    await deleteCareNote(deps, id);
    return true;
  });
}

export async function addLiveEvent(input: {
  date: string;
  time: string;
  event: string;
  ministry: string;
  location: string;
  owner: string;
}): Promise<LiveResult<CalendarEvent>> {
  return asAdmin((deps) => createCalendarEvent(deps, input));
}

export async function editLiveEvent(
  id: string,
  input: { date: string; time: string; event: string; ministry: string; location: string; owner: string },
): Promise<LiveResult<CalendarEvent>> {
  return asAdmin((deps) => updateCalendarEvent(deps, id, input));
}

export async function saveLiveCheck(
  eventId: string,
  input: Partial<Omit<CalendarCheck, "id" | "eventId">>,
): Promise<LiveResult<CalendarCheck>> {
  return asAdmin((deps) => saveCalendarCheck(deps, eventId, input));
}

export async function finishLiveMeeting(id: string): Promise<LiveResult<Meeting>> {
  return asAdmin((deps) => finishMeeting(deps, id));
}

export async function saveAgendaNote(id: string, notes: string): Promise<LiveResult<boolean>> {
  return asAdmin(async (deps) => {
    await saveAgendaNotes(deps, id, notes);
    return true;
  });
}
