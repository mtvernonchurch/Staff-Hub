import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MonthCalendar } from "@/components/month-calendar";
import { eventPlace, itemsOnDay, pcoDayItems, sheetDayItems, withoutRepeats } from "@/lib/calendar/items";
import type { CalendarEvent } from "@/lib/data/types";
import type { UpcomingEvent } from "@/lib/pco/types";

const today = "11/23/2026";

describe("day detail", () => {
  const pco: UpcomingEvent[] = [
    { id: "e1", name: "Staff lunch", startsAt: "2026-11-23T18:00:00Z", endsAt: "", location: "Office", allDay: false, day: "11/23/2026", source: "event", rooms: [] },
    { id: "e2", name: "Staff meeting", startsAt: "2026-11-23T19:00:00Z", endsAt: "", location: "Mt Vernon Church - 200 Mount Vernon Road, Columbus, MS 39702", allDay: false, day: "11/23/2026", source: "event", rooms: ["Fellowship Hall"] },
    { id: "g1", name: "Men's breakfast", startsAt: "2026-11-25T13:00:00Z", endsAt: "", location: "Men's group", allDay: false, day: "11/25/2026", source: "group", rooms: [] },
  ];
  const sheet: CalendarEvent[] = [
    { id: "cal_comms", date: "11/23/2026", time: "2:00 PM", event: "Comms check-in", ministry: "Communications", location: "Office", owner: "Harper Diaz", plan: "", volunteersReady: "", volunteersNeeded: "" },
  ];

  it("lists time, room, and source for one day, including Groups", () => {
    const items = [...sheetDayItems(sheet), ...pcoDayItems(pco)];
    const day = itemsOnDay(items, "11/23/2026");
    expect(day.map((item) => item.source).sort()).toEqual(["Calendar", "Event", "Event"]);
    expect(day.find((item) => item.name === "Staff meeting")?.location).toBe("Fellowship Hall");
    expect(itemsOnDay(items, "11/25/2026").map((item) => item.name)).toEqual(["Men's breakfast"]);
    const html = renderToStaticMarkup(createElement(MonthCalendar, { items, todayLabel: today }));
    expect(html).toContain("Staff lunch");
    expect(html).toContain("+1");
    expect(html).toContain("Men&#x27;s breakfast");
    expect(html).toContain("Choose a day");
    expect(html).toContain("<button");
    expect(html).toContain("Nothing scheduled");
  });
});

describe("event places and repeats", () => {
  it("names the booked rooms, or the place before the street address", () => {
    expect(eventPlace({ rooms: ["Worship Center", "Kids hallway"], location: "Mt Vernon Church - 200 Mount Vernon Road" })).toBe("Worship Center, Kids hallway");
    expect(eventPlace({ rooms: [], location: "Basement - 200 Mt Vernon Rd, Columbus, MS 39702" })).toBe("Basement");
    expect(eventPlace({ rooms: [], location: "Fellowship Hall" })).toBe("Fellowship Hall");
    expect(eventPlace({ rooms: [], location: "" })).toBe("");
  });

  it("drops a church calendar item that is already a Planning Center event that day", () => {
    const pcoItems = pcoDayItems([
      { id: "e1", name: "Jingle Jam", startsAt: "2026-12-13T22:00:00Z", endsAt: "", location: "", allDay: false, day: "12/13/2026", source: "event", rooms: ["Worship Center"] },
    ]);
    const sheetItems = sheetDayItems([
      { id: "c1", date: "12/13/2026", time: "4:00 PM", event: "Jingle Jam!", ministry: "", location: "", owner: "", plan: "", volunteersReady: "", volunteersNeeded: "" },
      { id: "c2", date: "12/14/2026", time: "", event: "Jingle Jam", ministry: "", location: "", owner: "", plan: "", volunteersReady: "", volunteersNeeded: "" },
      { id: "c3", date: "12/13/2026", time: "", event: "Christmas cards", ministry: "", location: "", owner: "", plan: "", volunteersReady: "", volunteersNeeded: "" },
    ]);
    expect(withoutRepeats(sheetItems, pcoItems).map((item) => item.id)).toEqual(["sheet-c2", "sheet-c3"]);
  });
});
