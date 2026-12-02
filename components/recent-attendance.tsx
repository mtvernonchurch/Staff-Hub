import { BarChart3, Users } from "lucide-react";
import { Heading } from "@/components/heading";
import type { RecentAttendance, SundayAttendance } from "@/lib/pco/types";
import { formatFriendly, parseSheetDate } from "@/lib/domain/dates";

const n = (value: number) => value.toLocaleString("en-US");

/** "317", "216 (one service not entered yet)", or "not entered yet". */
export function worshipFigure(day: SundayAttendance): string {
  if (day.worship === null) return "not entered yet";
  if (day.worshipMissing > 0) {
    return `${n(day.worship)} (${day.worshipMissing === 1 ? "one service" : `${day.worshipMissing} services`} not entered yet)`;
  }
  return n(day.worship);
}

function sourceLine(attendance: RecentAttendance, sample: boolean): string {
  if (sample) return "Sample Sunday numbers, not the live church.";
  return `From Planning Center Check-Ins: ${attendance.eventName}. Worship is the Worship headcount for each service. Kids are check-ins that aren't volunteers.`;
}

/**
 * The attendance card on Home. The coming Sunday only shows on Sunday itself,
 * while services are being counted.
 */
export function RecentAttendanceCard({ attendance, sample, today }: { attendance: RecentAttendance; sample: boolean; today: Date }) {
  const isSunday = today.getUTCDay() === 0;
  const counted = attendance.sundays.filter((row) => (parseSheetDate(row.sunday)?.getTime() ?? 0) <= today.getTime());
  return (
    <section className="card">
      <div className="card-head">
        <Heading icon={Users}>Recent attendance</Heading>
        {sample ? <span className="sample-chip">Sample</span> : null}
      </div>
      <p className="hint">{sourceLine(attendance, sample)}</p>
      {isSunday ? <SundayLine label="Today so far" day={attendance.coming} /> : null}
      <SundayLine label="Last Sunday" day={attendance.last} />
      <p className="hint">Last {counted.length} Sundays, oldest to newest. A dash means the Worship headcount isn&apos;t entered yet.</p>
      <p className="hint">Worship: {counted.map((row) => (row.worship === null ? "—" : n(row.worship))).join(" · ")}</p>
      <p className="hint">Kids: {counted.map((row) => n(row.kids)).join(" · ")}</p>
    </section>
  );
}

function SundayLine({ label, day }: { label: string; day: SundayAttendance }) {
  return (
    <article className="item">
      <div>
        <h3>{label}</h3>
        <p className="meta">
          <span>{formatFriendly(day.sunday)}</span>
          <span>Worship {worshipFigure(day)}</span>
          <span>Kids {n(day.kids)}</span>
          <span>Volunteers {n(day.volunteers)}</span>
        </p>
        {day.services.length > 0 ? (
          <p className="meta">
            {day.services.map((service) => (
              <span key={service.eventTimeId}>
                {service.label}: Worship {service.worship === null ? "not entered" : n(service.worship)}, Kids {n(service.kids)}
              </span>
            ))}
          </p>
        ) : null}
      </div>
    </article>
  );
}

/** Meeting mode's "Last Sunday": the same Planning Center numbers, as a small table by service. */
export function LastSundayCard({ attendance, sample }: { attendance: RecentAttendance; sample: boolean }) {
  const day = attendance.last;
  return (
    <section className="card">
      <div className="card-head">
        <Heading icon={BarChart3}>Last Sunday</Heading>
        <span>{formatFriendly(day.sunday)}{sample ? " · Sample" : ""}</span>
      </div>
      <p className="hint">{sourceLine(attendance, sample)}</p>
      {day.services.length === 0 ? (
        <p className="empty">No Sunday Services check-in times for this Sunday.</p>
      ) : (
        <table className="svc-table">
          <thead>
            <tr><th scope="col">Service</th><th scope="col">Worship</th><th scope="col">Kids</th><th scope="col">Volunteers</th></tr>
          </thead>
          <tbody>
            {day.services.map((service) => (
              <tr key={service.eventTimeId}>
                <th scope="row">{service.label}</th>
                <td>{service.worship === null ? <span className="muted">Not entered</span> : n(service.worship)}</td>
                <td>{n(service.kids)}</td>
                <td>{n(service.volunteers)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td>{day.worship === null ? <span className="muted">Not entered</span> : n(day.worship)}</td>
              <td>{n(day.kids)}</td>
              <td>{n(day.volunteers)}</td>
            </tr>
          </tfoot>
        </table>
      )}
      {day.worshipMissing > 0 && !sample ? (
        <p className="hint">Enter the Worship headcount in Planning Center Check-Ins. The hub shows it within about 15 minutes.</p>
      ) : null}
    </section>
  );
}
