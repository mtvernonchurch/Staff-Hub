import Link from "next/link";
import { CalendarDays, Clock } from "lucide-react";
import { Heading } from "@/components/heading";
import { eventPlace } from "@/lib/calendar/items";
import { chicagoToday, formatFriendly, formatUsDate, parseSheetDate } from "@/lib/domain/dates";
import { chicagoTime, groupEventsByDay } from "@/lib/pco/map";
import type { UpcomingEvent } from "@/lib/pco/types";

const MONTH = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short" });

/**
 * Events grouped by day: one date block per day (month and day), with that
 * day's events listed beside it, each with its time and room. Today gets a
 * filled navy block.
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
          {groupEventsByDay(rows).map((group) => {
            const day = parseSheetDate(group.day);
            const isToday = group.day === todayLabel;
            return (
              <li key={group.day} className="date-row">
                <span className={isToday ? "date-block is-today" : "date-block"} aria-hidden>
                  <span>{day ? MONTH.format(day).toUpperCase() : ""}</span>
                  <strong>{day ? day.getUTCDate() : ""}</strong>
                </span>
                <div className="date-day">
                  <h3 className="sr-only">{formatFriendly(group.day)}{isToday ? ", today" : ""}</h3>
                  <ul className="date-events">
                    {group.events.map((event) => {
                      const place = eventPlace(event);
                      return (
                        <li key={event.id} className="date-text">
                          <p className="date-title">{event.name}</p>
                          <p className="date-meta">
                            <Clock aria-hidden size={13} strokeWidth={2} />
                            <span>{event.allDay ? "All day" : chicagoTime(event.startsAt)}</span>
                          </p>
                          {place ? <p className="date-place">{place}</p> : null}
                        </li>
                      );
                    })}
                  </ul>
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
