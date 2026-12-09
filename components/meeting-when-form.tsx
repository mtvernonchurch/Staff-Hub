import { saveMeetingSectionAction } from "@/app/(hub)/actions";
import { SubmitButton } from "@/components/submit-button";
import type { Meeting } from "@/lib/data/types";
import { toInputDate } from "@/lib/domain/dates";
import { meetingWhen, toTimeInput } from "@/lib/domain/meeting-time";

/**
 * For admins: push the meeting to another day or time in one save. Everyone on
 * staff gets an alert with the new day and time.
 */
export function MeetingWhenForm({ meeting, returnTo, open = false }: { meeting: Meeting; returnTo: string; open?: boolean }) {
  return (
    <details className="meeting-when" open={open}>
      <summary>Change date or time <span>{meetingWhen(meeting)}</span></summary>
      <form action={saveMeetingSectionAction} className="stack-form">
        <input type="hidden" name="returnTo" value={returnTo} />
        <input type="hidden" name="id" value={meeting.id} />
        <input type="hidden" name="section" value="when" />
        <div className="pair-grid">
          <label className="field">Date<input type="date" name="date" required defaultValue={toInputDate(meeting.date)} /></label>
          <label className="field">Time<input type="time" name="time" required step={300} defaultValue={toTimeInput(meeting.time)} /></label>
        </div>
        <p className="hint">The staff get an alert with the new day and time. Meeting mode and Follow along live open this meeting on its new day.</p>
        <SubmitButton className="btn btn-primary" pendingLabel="Saving…">Save new date and time</SubmitButton>
      </form>
    </details>
  );
}
