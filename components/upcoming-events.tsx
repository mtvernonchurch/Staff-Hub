import Link from "next/link";
import { CalendarDays, Clock } from "lucide-react";
import { Heading } from "@/components/heading";
import { eventPlace } from "@/lib/calendar/items";
import { chicagoToday, formatFriendly, formatUsDate, parseSheetDate } from "@/lib/domain/dates";
import { chicagoTime } from "@/lib/pco/map";
import type { UpcomingEvent } from "@/lib/pco/types";

const MONTH = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short" });

/**
 * Events, each with a date block: the month and day on the left, then the
 * name, the time and the room. Today's events get a filled navy block.
 */
export function UpcomingEventsCard({
  events,
  sample,
  moreHref,
  heading = "Coming up",
  hint,
}: {
  events: UpcomingEvent[];
  sample: boolean;
  moreHref?: string;
  heading?: string;
  hint?: string;
}) {
  const rows = events.filter((event) => event.source !== "group");
  const todayLabel = formatUsDate(chicagoToday());
  const note = hint ?? (sample ? "The next 7 days. Sample events, not the live church calendar." : "The next 7 days, with the room each event is in.");
  return (
    <section className="card">
      <div className="card-head">
        <Heading icon={CalendarDays}>{heading}</Heading>
        {sample ? <span className="sample-chip">Sample</span> : <Link href="/this-week">Calendar</Link>}
      </div>
      <p className="hint">{note}</p>
      {rows.length === 0 ? <p className="empty">Nothing in this window.</p> : (
        <ul className="date-list">
          {rows.map((event) => {
            const day = parseSheetDate(event.day);
            const place = eventPlace(event);
            return (
              <li key={event.id} className="date-row">
                <span className={event.day === todayLabel ? "date-block is-today" : "date-block"} aria-hidden>
                  <span>{day ? MONTH.format(day).toUpperCase() : ""}</span>
                  <strong>{day ? day.getUTCDate() : ""}</strong>
                </span>
                <div className="date-text">
                  <p className="date-title">
                    <span className="sr-only">{formatFriendly(event.day)}{event.day === todayLabel ? ", today" : ""}: </span>
                    {event.name}
                  </p>
                  <p className="date-meta">
                    <Clock aria-hidden size={13} strokeWidth={2} />
                    <span>{event.allDay ? "All day" : chicagoTime(event.startsAt)}</span>
                  </p>
                  {place ? <p className="date-place">{place}</p> : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {moreHref ? <p className="hint"><Link href={moreHref}>Next 30 days</Link></p> : null}
    </section>
  );
}
