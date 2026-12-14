"use server";

import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/session";
import { isFrameworkError } from "@/lib/framework";
import { safeReturnTo, withQuery } from "@/lib/domain/links";
import { HubError } from "@/lib/hub-error";
import { setPresentationNotifyEmail, setPresentationReviewers, updatePresentationRequest } from "@/lib/services/presentation-requests";

function field(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "");
}

async function run(returnTo: string, notice: string, work: () => Promise<void>) {
  try {
    await work();
  } catch (error) {
    if (isFrameworkError(error)) throw error;
    const message = error instanceof HubError ? error.message : "Something went wrong. Please try again.";
    if (!(error instanceof HubError)) console.error(error instanceof Error ? error.message : error);
    redirect(withQuery(returnTo, "error", message));
  }
  redirect(withQuery(returnTo, "notice", notice));
}

export async function updatePresentationAction(formData: FormData) {
  const id = field(formData, "id");
  const returnTo = safeReturnTo(formData.get("returnTo"), `/requests/presentations/${id}`);
  await run(returnTo, "Presentation request saved.", async () => {
    const { staff, store } = await requireStaff();
    await updatePresentationRequest({ store, actor: staff }, id, {
      status: field(formData, "status"),
      approvedDate: field(formData, "approvedDate"),
      approvedMinutes: field(formData, "approvedMinutes"),
      notes: field(formData, "notes"),
    });
  });
}

export async function setPresentationNotifyAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/requests/presentations");
  await run(returnTo, "Presentation email saved.", async () => {
    const { staff, store } = await requireStaff();
    await setPresentationNotifyEmail({ store, actor: staff }, field(formData, "notifyEmail"));
  });
}

export async function setPresentationReviewersAction(formData: FormData) {
  const returnTo = safeReturnTo(formData.get("returnTo"), "/requests/presentations");
  await run(returnTo, "Presentation reviewers saved.", async () => {
    const { staff, store } = await requireStaff();
    await setPresentationReviewers({ store, actor: staff }, field(formData, "reviewers"));
  });
}
