import { NextResponse } from "next/server";
import { dataMode } from "@/lib/config";
import { getStore } from "@/lib/data";
import {
  PRESENT_THANKS_PATH,
  PRESENTATION_FILE_SLOTS,
  presentationRateLimit,
  type PresentationFormInput,
} from "@/lib/domain/presentation-request";
import { savePresentationFile } from "@/lib/graphics/presentation-file";
import { isFrameworkError } from "@/lib/framework";
import { HubError } from "@/lib/hub-error";
import { emailReady } from "@/lib/notify/config";
import { sendEmail } from "@/lib/notify/email";
import { submitPresentationRequest } from "@/lib/services/presentation-requests";

export const dynamic = "force-dynamic";

function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  if (forwarded && forwarded.length <= 80 && !/\s/.test(forwarded)) return forwarded;
  return "unknown";
}

function readInput(form: FormData): PresentationFormInput & { honeypot: string; openedAt: string } {
  return {
    organization: text(form, "organization"),
    contactName: text(form, "contactName"),
    contactEmail: text(form, "contactEmail"),
    contactPhone: text(form, "contactPhone"),
    relationship: text(form, "relationship"),
    relationshipOther: text(form, "relationshipOther"),
    sundays: [text(form, "sunday"), text(form, "sunday2"), text(form, "sunday3")],
    backupDate: text(form, "backupDate"),
    service: text(form, "service"),
    asks: form.getAll("ask").filter((value): value is string => typeof value === "string"),
    stageMinutes: text(form, "stageMinutes"),
    speaker: text(form, "speaker"),
    summary: text(form, "summary"),
    nextStep: text(form, "nextStep"),
    needs: form.getAll("need").filter((value): value is string => typeof value === "string"),
    needsOther: text(form, "needsOther"),
    videoLink: text(form, "videoLink"),
    privacy: text(form, "privacy") === "yes",
    honeypot: text(form, "fax_number"),
    openedAt: text(form, "openedAt"),
  };
}

function fail(request: Request, message: string) {
  const url = new URL("/present", request.url);
  url.searchParams.set("error", message.slice(0, 300));
  return NextResponse.redirect(url, 303);
}

/** Files travel with the submission. There is no separate public upload URL. */
export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const store = await getStore();
    const input = readInput(form);
    const files = PRESENTATION_FILE_SLOTS.flatMap((slot) => {
      const value = form.get(slot);
      if (!(value instanceof File) || value.size === 0) return [];
      return [
        {
          meta: { slot, name: value.name, type: value.type, size: value.size },
          save: (label: string) => savePresentationFile(store, value, slot, label),
        },
      ];
    });
    await submitPresentationRequest(
      {
        store,
        ip: clientIp(request),
        rateLimit: presentationRateLimit,
        files,
        send: async ({ to, subject, body, row: saved }) => {
          if (dataMode() !== "sheets" || !emailReady()) return;
          await sendEmail({
            email: to,
            name: "Presentation requests",
            title: subject,
            body,
            path: `/requests/presentations/${saved.id}`,
            tag: `present-${saved.id}`,
          });
        },
      },
      input,
    );
    return NextResponse.redirect(new URL(PRESENT_THANKS_PATH, request.url), 303);
  } catch (error) {
    if (isFrameworkError(error)) throw error;
    const message = error instanceof HubError ? error.message : "Something went wrong. Please try again.";
    if (!(error instanceof HubError)) console.error(error instanceof Error ? error.message : error);
    return fail(request, message);
  }
}

export function GET() {
  return NextResponse.json({ error: "Send the presentation form to submit a request." }, { status: 405 });
}
