import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { UpcomingEventsCard } from "@/components/upcoming-events";
import { greetingFor } from "@/lib/domain/dates";

describe("Home greeting", () => {
  it("says morning, afternoon, or evening by the Columbus hour", () => {
    expect(greetingFor(7)).toBe("Good morning");
    expect(greetingFor(11)).toBe("Good morning");
    expect(greetingFor(12)).toBe("Good afternoon");
    expect(greetingFor(16)).toBe("Good afternoon");
    expect(greetingFor(17)).toBe("Good evening");
    expect(greetingFor(21)).toBe("Good evening");
  });
});

describe("Coming up", () => {
  it("shows each date once, with that day's events, times and rooms under it", () => {
    const html = renderToStaticMarkup(createElement(UpcomingEventsCard, {
      sample: false,
      events: [
        { id: "e1", name: "Weekly Staff Meet", startsAt: "2026-12-07T19:30:00Z", endsAt: "", location: "", allDay: false, day: "12/7/2026", source: "event", rooms: ["Conference Room"] },
        { id: "e2", name: "New Hope Football Banquet", startsAt: "2026-12-08T00:00:00Z", endsAt: "", location: "", allDay: false, day: "12/7/2026", source: "event", rooms: [] },
        { id: "g1", name: "Men's breakfast", startsAt: "2026-12-12T13:00:00Z", endsAt: "", location: "", allDay: false, day: "12/12/2026", source: "group", rooms: [] },
        { id: "e3", name: "Jingle Jam", startsAt: "2026-12-13T22:00:00Z", endsAt: "", location: "", allDay: false, day: "12/13/2026", source: "event", rooms: ["Worship Center"] },
      ],
    }));
    expect(html.match(/class="date-block/g)).toHaveLength(2);
    expect(html.match(/<strong>7<\/strong>/g)).toHaveLength(1);
    expect(html).toContain("Mon, Dec 7");
    const dec7 = html.slice(html.indexOf("Mon, Dec 7"), html.indexOf("Sun, Dec 13"));
    expect(dec7).toContain("Weekly Staff Meet");
    expect(dec7).toContain("1:30 PM");
    expect(dec7).toContain("Conference Room");
    expect(dec7).toContain("New Hope Football Banquet");
    expect(dec7).toContain("6:00 PM");
    expect(html).toContain("4:00 PM");
    expect(html).toContain("Worship Center");
    expect(html).not.toContain("Men&#x27;s breakfast");
  });
});
