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
  it("shows a date block, the time and the room, and says the date for screen readers", () => {
    const html = renderToStaticMarkup(createElement(UpcomingEventsCard, {
      sample: false,
      events: [
        { id: "e1", name: "Jingle Jam", startsAt: "2026-12-13T22:00:00Z", endsAt: "", location: "", allDay: false, day: "12/13/2026", source: "event", rooms: ["Worship Center"] },
        { id: "g1", name: "Men's breakfast", startsAt: "2026-12-12T13:00:00Z", endsAt: "", location: "", allDay: false, day: "12/12/2026", source: "group", rooms: [] },
      ],
    }));
    expect(html).toContain("DEC");
    expect(html).toContain("<strong>13</strong>");
    expect(html).toContain("4:00 PM");
    expect(html).toContain("Worship Center");
    expect(html).toContain("Sun, Dec 13: </span>Jingle Jam");
    expect(html).not.toContain("Men&#x27;s breakfast");
  });
});
