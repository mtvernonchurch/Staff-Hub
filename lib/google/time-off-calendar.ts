import "server-only";
import { JWT } from "google-auth-library";
import { dataMode } from "@/lib/config";
import type { HubStore, TimeAway } from "@/lib/data/types";
import { TIME_OFF_CALENDAR_SETTING } from "@/lib/domain/desk";
import { timeOffEvent, type TimeOffCalendar } from "@/lib/domain/time-off-calendar";
import { HubError } from "@/lib/hub-error";
import { parseServiceAccount } from "@/lib/sheets/credentials";

const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events";
const SERVICE_ACCOUNT = "staff-hub-sheets@mv-staff-hub.iam.gserviceaccount.com";

function hubUrl(): string {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return host ? `https://${host}` : "https://staff.mtvernon.church";
}

async function calendarToken(): Promise<string> {
  const account = parseServiceAccount(process.env);
  const client = new JWT({ email: account.clientEmail, key: account.privateKey, scopes: [CALENDAR_SCOPE] });
  const token = (await client.getAccessToken()).token;
  if (!token) throw new HubError("The hub could not sign in to Google Calendar.");
  return token;
}

/** Explains a refusal from Google in words someone can act on. */
function calendarProblem(status: number, body: string): string {
  if (body.includes("accessNotConfigured") || body.includes("SERVICE_DISABLED")) {
    return "The Google Calendar API is off for the hub. Turn it on in Google Cloud (project mv-staff-hub).";
  }
  if (status === 404 || status === 403) {
    return `The hub can't add to the Staff Time Off calendar. Share it with ${SERVICE_ACCOUNT} and choose "Make changes to events".`;
  }
  return "Google Calendar didn't take the event. Try again in a minute.";
}

/** The real Staff Time Off calendar (in sample mode, a stand-in that only makes up an id). */
export function timeOffCalendar(store: HubStore): TimeOffCalendar {
  return {
    async addTimeOff(row: TimeAway) {
      if (dataMode() !== "sheets") return `sample-event-${row.id}`;
      const settings = await store.listSettings();
      const calendarId =
        settings.find((setting) => setting.key === TIME_OFF_CALENDAR_SETTING)?.value.trim() ||
        process.env.GOOGLE_TIME_OFF_CALENDAR_ID?.trim() ||
        "";
      if (!calendarId) throw new HubError(`No time off calendar is set yet. Add its calendar id to Hub Settings as ${TIME_OFF_CALENDAR_SETTING}.`);
      const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`, {
        method: "POST",
        headers: { Authorization: `Bearer ${await calendarToken()}`, "Content-Type": "application/json" },
        body: JSON.stringify(timeOffEvent(row, hubUrl())),
      });
      if (!response.ok) {
        const body = await response.text();
        console.error("Time off calendar refused the event", response.status, body.slice(0, 300));
        throw new HubError(calendarProblem(response.status, body));
      }
      const event = (await response.json()) as { id?: string };
      if (!event.id) throw new HubError("Google Calendar didn't give back the event. Try again in a minute.");
      return event.id;
    },
  };
}
