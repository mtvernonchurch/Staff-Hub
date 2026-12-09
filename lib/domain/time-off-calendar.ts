import type { TimeAway } from "@/lib/data/types";
import { addUtcDays, parseSheetDate } from "@/lib/domain/dates";

/** Puts approved time away on the Staff Time Off Google calendar. Gives back the event id. */
export type TimeOffCalendar = {
  addTimeOff(row: TimeAway): Promise<string>;
};

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * The all-day calendar event for approved time away. It says who is out, as the
 * hub's Calendar tab does, but not the reason (a sick day stays private).
 */
export function timeOffEvent(row: TimeAway, hubUrl: string) {
  const first = parseSheetDate(row.start);
  const last = parseSheetDate(row.end) ?? first;
  if (!first || !last) throw new Error("Time away is missing its dates.");
  const lines = [
    row.halfDay ? "Half day." : "",
    row.coverage ? `${row.coverage} is covering.` : "",
    `Approved in the Staff Hub: ${hubUrl}/requests/away/${row.id}`,
  ].filter(Boolean);
  return {
    summary: `${row.requestedBy} is out${row.halfDay ? " (half day)" : ""}`,
    description: lines.join("\n"),
    start: { date: isoDay(first) },
    // Google's all-day events end the day after the last day.
    end: { date: isoDay(addUtcDays(last, 1)) },
    transparency: "transparent",
    extendedProperties: { private: { staffHubAway: row.id } },
  };
}
