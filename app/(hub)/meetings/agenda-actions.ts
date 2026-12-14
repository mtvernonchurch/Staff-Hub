"use server";

import { revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/domain/access";
import { withQuery } from "@/lib/domain/links";
import { isFrameworkError } from "@/lib/framework";
import { HubError } from "@/lib/hub-error";
import { LIVE_MEETING_TAG } from "@/lib/meeting/live";
import { requireStaff } from "@/lib/session";
import { addAgendaItem, saveAgendaSettings, sendAgendaRequests } from "@/lib/services/agenda";

function field(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "");
}

function fail(path: string, error: unknown): never {
  if (isFrameworkError(error)) throw error;
  const message = error instanceof HubError ? error.message : "Something went wrong. Please try again.";
  if (!(error instanceof HubError)) console.error(error instanceof Error ? error.message : error);
  redirect(withQuery(path, "error", message));
}

export async function addAgendaItemAction(formData: FormData) {
  const back = "/meetings/agenda";
  try {
    const { staff, store } = await requireStaff();
    const item = await addAgendaItem(
      { store, actor: staff },
      { title: field(formData, "title"), details: field(formData, "details"), owner: field(formData, "owner") },
    );
    revalidateTag(LIVE_MEETING_TAG, { expire: 0 });
    redirect(withQuery(`/meetings/${item.meetingId}`, "notice", "Added to the meeting."));
  } catch (error) {
    fail(back, error);
  }
}

export async function saveAgendaSettingsAction(formData: FormData) {
  const back = "/meetings";
  try {
    const { staff, store } = await requireStaff();
    if (!isAdmin(staff)) throw new HubError("Only an admin can change the agenda request.");
    await saveAgendaSettings(store, { enabled: field(formData, "enabled") === "yes", time: field(formData, "time") });
  } catch (error) {
    fail(back, error);
  }
  redirect(withQuery(back, "notice", "Agenda request saved."));
}

export async function sendAgendaNowAction() {
  const back = "/meetings";
  try {
    const { staff, store } = await requireStaff();
    if (!isAdmin(staff)) throw new HubError("Only an admin can send the agenda request.");
    const result = await sendAgendaRequests(store, new Date(), undefined, { manual: true });
    const notice = result.sent ? "Agenda request sent." : result.reason ?? "The agenda request was not sent.";
    redirect(withQuery(back, "notice", notice));
  } catch (error) {
    fail(back, error);
  }
}
