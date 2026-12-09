import { StaffOptions } from "@/components/records";
import type { StaffMember, TimeAway } from "@/lib/data/types";
import { toInputDate } from "@/lib/domain/dates";
import { AWAY_KINDS } from "@/lib/domain/desk";

/** The time away fields, blank for a new request or filled in when it comes back with a note. */
export function AwayFields({ people, row }: { people: StaffMember[]; row?: TimeAway }) {
  return (
    <>
      <label className="field">Type
        <select name="kind" required defaultValue={row?.kind ?? "PTO/vacation"}>
          {AWAY_KINDS.map((kind) => <option key={kind}>{kind}</option>)}
        </select>
      </label>
      <label className="field">Start<input type="date" name="start" required defaultValue={row ? toInputDate(row.start) : undefined} /></label>
      <label className="field">End<input type="date" name="end" required defaultValue={row ? toInputDate(row.end) : undefined} /></label>
      <label className="checks"><input type="checkbox" name="halfDay" value="yes" defaultChecked={row?.halfDay} /> Half day (uses the start date)</label>
      <label className="field">Who&apos;s covering <span>optional</span>
        <select name="coverage" defaultValue={row?.coverage ?? ""}>
          <option value="">No one named</option>
          <StaffOptions staff={people} />
        </select>
      </label>
      <label className="field">Notes <span>optional</span><textarea name="notes" maxLength={1000} defaultValue={row?.notes} /></label>
    </>
  );
}
