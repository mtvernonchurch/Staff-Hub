import { saveAgendaSettingsAction, sendAgendaNowAction } from "@/app/(hub)/meetings/agenda-actions";
import { SubmitButton } from "@/components/submit-button";
import { parseAgendaTime } from "@/lib/domain/agenda";

function timeInput(stored: string): string {
  const time = parseAgendaTime(stored);
  return `${String(time.hour).padStart(2, "0")}:${String(time.minute).padStart(2, "0")}`;
}

/** Admins turn the Monday agenda email on or off, and can send it once by hand. */
export function AgendaSettings({
  enabled,
  time,
  sentLabel,
}: {
  enabled: boolean;
  time: string;
  sentLabel: string;
}) {
  return (
    <section className="card" style={{ marginTop: 16 }}>
      <h2>Monday agenda request</h2>
      <p className="hint">
        On Mondays the hub asks active staff for agenda items. It checks at 10:00 AM Central during daylight time and again an hour later, which is 10:00 AM during standard time, and sends once. A later time than those two checks needs Send now.
        {sentLabel ? ` Last sent for ${sentLabel}.` : ""}
      </p>
      <form action={saveAgendaSettingsAction} className="stack-form">
        <label className="checks">
          <input type="checkbox" name="enabled" value="yes" defaultChecked={enabled} /> Send it each Monday
        </label>
        <label className="field">
          Send at
          <input type="time" name="time" required step={300} defaultValue={timeInput(time)} />
        </label>
        <SubmitButton className="btn">Save agenda request</SubmitButton>
      </form>
      <form action={sendAgendaNowAction}>
        <SubmitButton className="btn btn-small">Send agenda request now</SubmitButton>
      </form>
    </section>
  );
}
