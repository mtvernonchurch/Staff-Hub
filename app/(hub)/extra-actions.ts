"use server";

import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/session";
import { isFrameworkError } from "@/lib/framework";
import { safeReturnTo, withQuery } from "@/lib/domain/links";
import { HubError } from "@/lib/hub-error";
import { acknowledgeStaffPin, createStaffPin, deleteStaffPin, updateStaffPin } from "@/lib/services/pins";
import { createCalendarRequest, createMaintenanceRequest, createSocialRequest, updateRequest } from "@/lib/services/hub";
import { createEventPlan, updateEventPlan } from "@/lib/services/event-plans";
import { requestFileFromForm } from "@/lib/graphics/request-file";
import { deliverGraphicsMessage, deliverGraphicsRequest, graphicsMailReady, graphicsRequestTo } from "@/lib/graphics/deliver";
import { publishApprovedFiles } from "@/lib/graphics/publish";
import { GRAPHIC_MAX_BYTES, checkRequestFile, isImageType, readGraphic, savePrivateDraft } from "@/lib/graphics/store";
import { siteUrl } from "@/lib/notify/config";
import {
  approveGraphicsRequest,
  finishGraphicsRequest,
  requestGraphicsChanges,
  sendGraphicsForReview,
  startGraphicsWork,
  uploadGraphicsDrafts,
  type GraphicsReviewIo,
} from "@/lib/services/graphics-review";
import type { HubStore } from "@/lib/data/types";
import { isFileKind } from "@/lib/domain/request-files";
import { addRequestFile, removeRequestFile } from "@/lib/services/request-files";
import {
  createGraphicsRequest,
  createTimeAway,
  addTimeAwayToCalendar,
  decideTimeAway,
  noteTimeAway,
  resendTimeAway,
  type CalendarResult,
  setAwayApprover,
  setCalendarOwner,
  setGraphicsOwner,
  setMaintenanceOwner,
  setSocialOwner,
  setSupplyOwner,
  setWorkStatus,
  updateGraphicsRequest,
} from "@/lib/services/desk";
import { timeOffCalendar } from "@/lib/google/time-off-calendar";

function field(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "");
}

function fields(formData: FormData, name: string): string[] {
  return formData.getAll(name).map((value) => String(value));
}

/** Runs a form's work, then goes back with its notice (the work can give back a different one) or the error. */
async function run(returnTo: string, notice: string, work: () => Promise<void | string>) {
  try {
    notice = (await work()) || notice;
  } catch (error) {
    if (isFrameworkError(error)) throw error;
    const message = error instanceof HubError ? error.message : "Something went wrong. Please try again.";
    if (!(error instanceof HubError)) console.error(error instanceof Error ? error.message : error);
    redirect(withQuery(returnTo, "error", message));
  }
  redirect(withQuery(returnTo, "notice", notice));
}

export async function createStaffPinAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/");
  await run(returnTo, "Pinned for everyone.", async () => {
    const { staff, store } = await requireStaff();
    await createStaffPin(
      { store, actor: staff },
      {
        title: field(formData, "title"),
        message: field(formData, "message"),
        link: field(formData, "link"),
        priority: field(formData, "priority"),
        showUntil: field(formData, "showUntil"),
      },
    );
  });
}

export async function editStaffPinAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/");
  await run(returnTo, "Saved.", async () => {
    const { staff, store } = await requireStaff();
    await updateStaffPin({ store, actor: staff }, field(formData, "id"), {
      title: field(formData, "title"),
      message: field(formData, "message"),
      link: field(formData, "link"),
      priority: field(formData, "priority"),
      showUntil: field(formData, "showUntil"),
    });
  });
}

export async function deleteStaffPinAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/");
  await run(returnTo, "Removed.", async () => {
    const { staff, store } = await requireStaff();
    await deleteStaffPin({ store, actor: staff }, field(formData, "id"));
  });
}

export async function acknowledgeStaffPinAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/");
  await run(returnTo, "Got it.", async () => {
    const { staff, store } = await requireStaff();
    await acknowledgeStaffPin({ store, actor: staff }, field(formData, "id"));
  });
}

export async function setGraphicsOwnerAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/requests");
  await run(returnTo, "Graphics requests will go to that person.", async () => {
    const { staff, store } = await requireStaff();
    await setGraphicsOwner({ store, actor: staff }, field(formData, "owner"));
  });
}

export async function setSupplyOwnerAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/requests");
  await run(returnTo, "Office supply orders will go to that person.", async () => {
    const { staff, store } = await requireStaff();
    await setSupplyOwner({ store, actor: staff }, field(formData, "owner"));
  });
}

export async function setCalendarOwnerAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/requests");
  await run(returnTo, "Calendar requests will go to that person.", async () => {
    const { staff, store } = await requireStaff();
    await setCalendarOwner({ store, actor: staff }, field(formData, "owner"));
  });
}

export async function createCalendarRequestAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/requests");
  await run(returnTo, "Calendar request sent.", async () => {
    const { staff, store } = await requireStaff();
    await createCalendarRequest(
      { store, actor: staff },
      {
        type: field(formData, "type"),
        title: field(formData, "title"),
        date: field(formData, "date"),
        allDay: field(formData, "allDay") === "yes",
        start: field(formData, "start"),
        end: field(formData, "end"),
        rooms: fields(formData, "rooms"),
        otherRoom: field(formData, "otherRoom"),
        repeats: field(formData, "repeats"),
        publicCalendar: field(formData, "publicCalendar"),
        setup: field(formData, "setup"),
        notes: field(formData, "notes"),
      },
      { saveFile: requestFileFromForm(formData, store) },
    );
  });
}

export async function setMaintenanceOwnerAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/requests");
  await run(returnTo, "Maintenance requests will go to that person.", async () => {
    const { staff, store } = await requireStaff();
    await setMaintenanceOwner({ store, actor: staff }, field(formData, "owner"));
  });
}

export async function createMaintenanceRequestAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/requests");
  await run(returnTo, "Maintenance request sent.", async () => {
    const { staff, store } = await requireStaff();
    await createMaintenanceRequest(
      { store, actor: staff },
      {
        title: field(formData, "title"),
        where: field(formData, "where"),
        urgency: field(formData, "urgency"),
        details: field(formData, "details"),
        link: field(formData, "link"),
      },
      { saveFile: requestFileFromForm(formData, store) },
    );
  });
}

export async function setSocialOwnerAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/requests");
  await run(returnTo, "Social media requests will go to that person.", async () => {
    const { staff, store } = await requireStaff();
    await setSocialOwner({ store, actor: staff }, field(formData, "owner"));
  });
}

export async function setAwayApproverAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/requests");
  await run(returnTo, "Time away requests will go to that person to approve.", async () => {
    const { staff, store } = await requireStaff();
    await setAwayApprover({ store, actor: staff }, field(formData, "owner"));
  });
}

export async function createSocialRequestAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/requests");
  await run(returnTo, "Social media request sent.", async () => {
    const { staff, store } = await requireStaff();
    await createSocialRequest(
      { store, actor: staff },
      {
        title: field(formData, "title"),
        ministry: field(formData, "ministry"),
        platforms: fields(formData, "platforms"),
        postOn: field(formData, "neededBy"),
        copy: field(formData, "copy"),
        link: field(formData, "link"),
      },
      { saveFile: requestFileFromForm(formData, store) },
    );
  });
}

export async function createGraphicsRequestAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/requests?new=graphics");
  let id = "";
  let email = "preview";
  try {
    const { staff, store } = await requireStaff();
    const row = await createGraphicsRequest(
      { store, actor: staff },
      {
        ministry: field(formData, "ministry"),
        event: field(formData, "event"),
        eventDate: field(formData, "eventDate"),
        neededBy: field(formData, "neededBy"),
        description: field(formData, "wording"),
        links: field(formData, "links"),
        purpose: field(formData, "purpose"),
        name: field(formData, "name"),
        email: field(formData, "email"),
        placements: fields(formData, "placements"),
        eventTime: field(formData, "eventTime"),
        location: field(formData, "location"),
        wording: field(formData, "wording"),
        notes: field(formData, "notes"),
      },
      { saveFile: requestFileFromForm(formData, store) },
    );
    id = row.id;
    const delivery = await deliverGraphicsRequest(row);
    email = delivery.failed ? "failed" : delivery.sent ? "sent" : "preview";
  } catch (error) {
    if (isFrameworkError(error)) throw error;
    const message = error instanceof HubError ? error.message : "Something went wrong. Please try again.";
    if (!(error instanceof HubError)) console.error(error instanceof Error ? error.message : error);
    redirect(withQuery(returnTo, "error", message));
  }
  redirect(`/requests/graphics/thanks?id=${encodeURIComponent(id)}&email=${email}`);
}

export async function updateGraphicsRequestAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/requests");
  await run(returnTo, "Updated.", async () => {
    const { staff, store } = await requireStaff();
    await updateGraphicsRequest({ store, actor: staff }, field(formData, "id"), {
      assignedTo: formData.has("assignedTo") ? field(formData, "assignedTo") : undefined,
    });
  });
}

function reviewIo(store: HubStore): GraphicsReviewIo {
  return {
    saveDraft: async (file, label) => {
      const saved = await savePrivateDraft(store, file, label);
      return { id: saved.id, name: saved.name };
    },
    publish: (files, month) => publishApprovedFiles(store, files, month),
    deliver: (message) => deliverGraphicsMessage(message),
    pageUrl: (id) => `${siteUrl()}/requests/graphics/${id}`,
    commsInbox: () => graphicsRequestTo(),
    readImage: async (fileId) => {
      if (!graphicsMailReady()) return null;
      const file = await readGraphic(store, fileId);
      if (!file || !isImageType(file.type)) return null;
      return { filename: file.name, type: file.type, bytes: Buffer.from(file.body) };
    },
  };
}

function draftFiles(formData: FormData): File[] {
  const accepted: File[] = [];
  let total = 0;
  for (const value of formData.getAll("draft")) {
    if (!(value instanceof File) || value.size === 0) continue;
    const checked = checkRequestFile(value);
    if (!checked) continue;
    total += checked.size;
    if (total > GRAPHIC_MAX_BYTES) throw new HubError("Those files together are over 4 MB. Upload fewer files, or a smaller copy.");
    accepted.push(checked);
  }
  return accepted;
}

async function graphicsStep(id: string, notice: string, work: () => Promise<{ notice?: string; email?: string } | void>) {
  const returnTo = `/requests/graphics/${encodeURIComponent(id)}`;
  let extra: { notice?: string; email?: string } | void;
  try {
    extra = await work();
  } catch (error) {
    if (isFrameworkError(error)) throw error;
    const message = error instanceof HubError ? error.message : "Something went wrong. Please try again.";
    if (!(error instanceof HubError)) console.error(error instanceof Error ? error.message : error);
    redirect(withQuery(returnTo, "error", message));
  }
  const path = withQuery(returnTo, "notice", extra?.notice || notice);
  redirect(extra?.email ? withQuery(path, "email", extra.email) : path);
}

function mailFlag(mail: { sent: boolean; failed: boolean }): string {
  return mail.failed ? "failed" : mail.sent ? "sent" : "preview";
}

export async function startGraphicsWorkAction(formData: FormData) {
  const id = field(formData, "id");
  await graphicsStep(id, "Marked in progress.", async () => {
    const { staff, store } = await requireStaff();
    await startGraphicsWork({ store, actor: staff }, id);
  });
}

export async function uploadGraphicsDraftAction(formData: FormData) {
  const id = field(formData, "id");
  await graphicsStep(id, "Draft saved.", async () => {
    const { staff, store } = await requireStaff();
    const version = await uploadGraphicsDrafts({ store, actor: staff }, reviewIo(store), id, draftFiles(formData));
    return { notice: `Draft saved as version ${version}.` };
  });
}

export async function readyGraphicsAction(formData: FormData) {
  const id = field(formData, "id");
  await graphicsStep(id, "Ready for review.", async () => {
    const { staff, store } = await requireStaff();
    const mail = await sendGraphicsForReview({ store, actor: staff }, reviewIo(store), id);
    return { email: mailFlag(mail) };
  });
}

export async function changesGraphicsAction(formData: FormData) {
  const id = field(formData, "id");
  await graphicsStep(id, "Changes requested.", async () => {
    const { staff, store } = await requireStaff();
    const mail = await requestGraphicsChanges({ store, actor: staff }, reviewIo(store), id, field(formData, "note"));
    return { email: mailFlag(mail) };
  });
}

export async function approveGraphicsAction(formData: FormData) {
  const id = field(formData, "id");
  await graphicsStep(id, "Approved.", async () => {
    const { staff, store } = await requireStaff();
    const mail = await approveGraphicsRequest({ store, actor: staff }, reviewIo(store), id);
    return { email: mailFlag(mail) };
  });
}

export async function createTimeAwayAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/requests");
  await run(returnTo, "Time away sent for approval.", async () => {
    const { staff, store } = await requireStaff();
    await createTimeAway(
      { store, actor: staff },
      {
        kind: field(formData, "kind"),
        start: field(formData, "start"),
        end: field(formData, "end"),
        halfDay: formData.get("halfDay") === "yes",
        notes: field(formData, "notes"),
        coverage: field(formData, "coverage"),
      },
      { saveFile: requestFileFromForm(formData, store) },
    );
  });
}

function calendarNotice(lead: string, result: CalendarResult): string {
  if (result.added) return `${lead} It's on the Staff Time Off calendar.`;
  return result.problem ? `${lead} It isn't on the Staff Time Off calendar yet: ${result.problem}` : lead;
}

export async function decideTimeAwayAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/requests");
  const status = field(formData, "status");
  await run(returnTo, status === "Approved" ? "Approved." : "Denied.", async () => {
    const { staff, store } = await requireStaff();
    const result = await decideTimeAway({ store, actor: staff, calendar: timeOffCalendar(store) }, field(formData, "id"), status);
    return status === "Approved" ? calendarNotice("Approved.", result) : undefined;
  });
}

export async function noteTimeAwayAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/requests");
  await run(returnTo, "Sent back with your note.", async () => {
    const { staff, store } = await requireStaff();
    await noteTimeAway({ store, actor: staff }, field(formData, "id"), field(formData, "note"));
  });
}

export async function resendTimeAwayAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/requests");
  await run(returnTo, "Sent back for approval.", async () => {
    const { staff, store } = await requireStaff();
    await resendTimeAway({ store, actor: staff }, field(formData, "id"), {
      kind: field(formData, "kind"),
      start: field(formData, "start"),
      end: field(formData, "end"),
      halfDay: formData.get("halfDay") === "yes",
      notes: field(formData, "notes"),
      coverage: field(formData, "coverage"),
    });
  });
}

export async function addTimeAwayToCalendarAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/requests");
  await run(returnTo, "Added to the Staff Time Off calendar.", async () => {
    const { staff, store } = await requireStaff();
    const result = await addTimeAwayToCalendar({ store, actor: staff, calendar: timeOffCalendar(store) }, field(formData, "id"));
    if (!result.added) throw new HubError(result.problem ?? "It couldn't be added to the calendar.");
  });
}

function checked(formData: FormData, name: string): boolean {
  return field(formData, name) === "yes";
}

function eventPlanInput(formData: FormData) {
  return {
    name: field(formData, "name"),
    lead: field(formData, "lead"),
    scope: field(formData, "scope"),
    startDate: field(formData, "startDate"),
    endDate: field(formData, "endDate"),
    startTime: field(formData, "startTime"),
    endTime: field(formData, "endTime"),
    attendance: field(formData, "attendance"),
    minors: field(formData, "minors"),
    purpose: field(formData, "purpose"),
    seniorPastor: checked(formData, "seniorPastor"),
    pastoralLeadership: checked(formData, "pastoralLeadership"),
    room: checked(formData, "room"),
    roomNotes: field(formData, "roomNotes"),
    production: checked(formData, "production"),
    productionNotes: field(formData, "productionNotes"),
    childcare: checked(formData, "childcare"),
    childcareAges: field(formData, "childcareAges"),
    security: checked(formData, "security"),
    securityNotes: field(formData, "securityNotes"),
    food: checked(formData, "food"),
    foodNotes: field(formData, "foodNotes"),
    budget: checked(formData, "budget"),
    estimatedCost: field(formData, "estimatedCost"),
    budgetNotes: field(formData, "budgetNotes"),
    volunteers: checked(formData, "volunteers"),
    volunteerNotes: field(formData, "volunteerNotes"),
    registration: checked(formData, "registration"),
    registrationFee: field(formData, "registrationFee"),
    registrationCap: field(formData, "registrationCap"),
    registrationNotes: field(formData, "registrationNotes"),
  };
}

export async function createEventPlanAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/requests?new=event");
  await run(returnTo, "Event Plan sent.", async () => {
    const { staff, store } = await requireStaff();
    const row = await createEventPlan({ store, actor: staff }, eventPlanInput(formData));
    redirect(withQuery(`/requests/events/${row.id}`, "notice", "Event Plan sent. It is on the Event Board for approval."));
  });
}

export async function updateEventPlanAction(formData: FormData) {
  const id = field(formData, "id");
  const returnTo = safeReturnTo(formData.get("returnTo"), `/requests/events/${id}`);
  await run(returnTo, "Event Plan saved.", async () => {
    const { staff, store } = await requireStaff();
    await updateEventPlan({ store, actor: staff }, id, {
      ...eventPlanInput(formData),
      status: field(formData, "status"),
      thankTeam: checked(formData, "thankTeam"),
      receiptsIn: checked(formData, "receiptsIn"),
      recapSaved: checked(formData, "recapSaved"),
    });
  });
}

export async function setWorkStatusAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/");
  await run(returnTo, "Saved where you're working today.", async () => {
    const { staff, store } = await requireStaff();
    await setWorkStatus({ store, actor: staff }, { place: field(formData, "place"), note: field(formData, "note") });
  });
}

export async function addRequestFileAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/requests");
  await run(returnTo, "File added.", async () => {
    const { staff, store } = await requireStaff();
    const kind = field(formData, "kind");
    if (!isFileKind(kind)) throw new HubError("That request can't take files.");
    await addRequestFile({ store, actor: staff }, kind, field(formData, "id"), requestFileFromForm(formData, store));
  });
}

export async function removeRequestFileAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/requests");
  await run(returnTo, "File removed.", async () => {
    const { staff, store } = await requireStaff();
    const kind = field(formData, "kind");
    if (!isFileKind(kind)) throw new HubError("That request can't take files.");
    await removeRequestFile({ store, actor: staff }, kind, field(formData, "id"), field(formData, "link"));
  });
}

/**
 * The one-tap check on a request list: finishes the request ("done"), or
 * approves what's waiting on you ("approve"). It goes back to the same list.
 */
export async function quickRequestAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/requests");
  const kind = field(formData, "kind");
  const action = field(formData, "action");
  const id = field(formData, "id");
  await run(returnTo, action === "approve" ? "Approved. It's off your list." : "Marked done. It's off the list.", async () => {
    const { staff, store } = await requireStaff();
    const deps = { store, actor: staff };
    if (action !== "done" && action !== "approve") throw new HubError("That check doesn't do anything.");
    if (kind === "graphics") {
      if (action === "done") await finishGraphicsRequest(deps, id);
      else await approveGraphicsRequest(deps, reviewIo(store), id);
      return;
    }
    if (kind === "away") {
      if (action !== "approve") throw new HubError("Time away is approved, not marked done.");
      const result = await decideTimeAway({ ...deps, calendar: timeOffCalendar(store) }, id, "Approved");
      return calendarNotice("Approved. It's off your list.", result);
    }
    if (!["request", "supplies", "calendar", "maintenance", "social"].includes(kind)) throw new HubError("That request can't be checked off here.");
    await updateRequest(deps, id, { status: action === "approve" ? "Approved" : "Done" });
  });
}
