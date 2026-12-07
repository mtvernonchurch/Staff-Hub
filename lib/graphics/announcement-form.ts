import "server-only";
import type { HubStore } from "@/lib/data/types";
import { checkGraphic, saveGraphic } from "@/lib/graphics/store";
import type { AnnouncementInput } from "@/lib/services/hub";

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

/** Reads the simple announcement form: title, date, area, description, graphic and channels. */
export function announcementFromForm(formData: FormData, store: HubStore): AnnouncementInput {
  const upload = formData.get("graphic");
  const file = checkGraphic(upload instanceof File ? upload : null);
  const event = text(formData, "event");
  return {
    event,
    details: text(formData, "details"),
    date: text(formData, "date"),
    ministry: text(formData, "ministry"),
    channels: formData.getAll("channels").map((value) => String(value)),
    meetingId: text(formData, "meetingId"),
    saveGraphic: file ? async () => (await saveGraphic(store, file, event)).link : undefined,
  };
}
