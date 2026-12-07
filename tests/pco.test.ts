import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LastSundayCard, RecentAttendanceCard, worshipFigure } from "@/components/recent-attendance";
import { pcoList } from "@/lib/pco/client";
import { addUtcDays } from "@/lib/domain/dates";
import { eventsWithinDays, groupsFeedIds, mapEventInstances, mapBookedRooms, mapGroupEvents, mapSundayAttendance, withRooms } from "@/lib/pco/map";
import { homeEvents, loadRecentAttendance, shouldUseLivePco } from "@/lib/pco/load";
import { sampleAttendance, sampleUpcomingEvents } from "@/lib/pco/sample";
import type { PcoDocument } from "@/lib/pco/types";

const today = new Date(Date.UTC(2026, 10, 23));
const secret = "super-secret-token";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
}

describe("Planning Center event mapping", () => {
  const docs: PcoDocument[] = [{
    data: [
      {
        type: "EventInstance",
        id: "later",
        attributes: { starts_at: "2026-11-29T15:00:00Z", ends_at: "2026-11-29T16:00:00Z", location: "Worship room", all_day_event: false },
        relationships: { event: { data: { type: "Event", id: "sunday" } } },
      },
      {
        type: "EventInstance",
        id: "pending",
        attributes: { starts_at: "2026-11-24T18:00:00Z", location: "Office" },
        relationships: { event: { data: { type: "Event", id: "hold" } } },
      },
      {
        type: "EventInstance",
        id: "block",
        attributes: { starts_at: "2026-11-25T18:00:00Z", kind: "blockout" },
        relationships: { event: { data: { type: "Event", id: "away" } } },
      },
      {
        type: "EventInstance",
        id: "first",
        attributes: { starts_at: "2026-11-23T18:00:00Z", location: "" },
        relationships: { event: { data: { type: "Event", id: "lunch" } } },
      },
    ],
    included: [
      { type: "Event", id: "sunday", attributes: { name: "Sunday worship", approval_status: "A" } },
      { type: "Event", id: "hold", attributes: { name: "On hold", approval_status: "P" } },
      { type: "Event", id: "away", attributes: { name: "Block", approval_status: "A", kind: "blockout" } },
      { type: "Event", id: "lunch", attributes: { name: "Staff lunch", approval_status: "approved" } },
    ],
  }];

  it("keeps approved instances in start order and drops pending, blockouts, and Groups feeds", () => {
    const events = mapEventInstances(docs, today, addUtcDays(today, 14));
    expect(events.map((event) => event.name)).toEqual(["Staff lunch", "Sunday worship"]);
    expect(events.every((event) => event.source === "event")).toBe(true);
    expect(events[1]?.location).toBe("Worship room");
    expect(events[1]?.day).toBe("11/29/2026");
    expect(eventsWithinDays(events, today, 1).map((event) => event.id)).toEqual(["first"]);
    const withGroup = mapEventInstances([{
      data: [{
        type: "EventInstance",
        id: "group-instance",
        attributes: { starts_at: "2026-11-24T15:00:00Z" },
        relationships: { event: { data: { type: "Event", id: "mens" } } },
      }],
      included: [{
        type: "Event",
        id: "mens",
        attributes: { name: "Men's breakfast", approval_status: "A" },
        relationships: { feed: { data: { type: "Feed", id: "feed-groups" } } },
      }],
    }], today, addUtcDays(today, 14), { eventIds: new Set(["mens"]), feedIds: new Set(["feed-groups"]) });
    expect(withGroup).toEqual([]);
  });
});

describe("rooms on events, and Groups events", () => {
  it("puts each booked room on its event and drops equipment and bookings with no event", () => {
    const rooms = mapBookedRooms([{
      data: [
        {
          type: "ResourceBooking",
          id: "b1",
          attributes: { starts_at: "2026-11-24T15:00:00Z", ends_at: "2026-11-24T16:00:00Z" },
          relationships: {
            event: { data: { type: "Event", id: "meet" } },
            event_instance: { data: { type: "EventInstance", id: "i1" } },
            resource: { data: { type: "Resource", id: "hall" } },
          },
        },
        {
          type: "ResourceBooking",
          id: "b2",
          attributes: { starts_at: "2026-11-24T15:00:00Z" },
          relationships: {
            event_instance: { data: { type: "EventInstance", id: "i1" } },
            resource: { data: { type: "Resource", id: "van" } },
          },
        },
        {
          type: "ResourceBooking",
          id: "b3",
          attributes: { starts_at: "2026-11-24T15:00:00Z" },
          relationships: {
            event_instance: { data: { type: "EventInstance", id: "i1" } },
            resource: { data: { type: "Resource", id: "kitchen" } },
          },
        },
        {
          type: "ResourceBooking",
          id: "b4",
          attributes: { starts_at: "2026-11-25T15:00:00Z" },
          relationships: { resource: { data: { type: "Resource", id: "hall" } } },
        },
      ],
      included: [
        { type: "Resource", id: "hall", attributes: { name: "Fellowship Hall", kind: "Room" } },
        { type: "Resource", id: "kitchen", attributes: { name: "Kitchen", kind: "Room" } },
        { type: "Resource", id: "van", attributes: { name: "Van", kind: "Resource" } },
      ],
    }]);
    expect([...rooms.entries()]).toEqual([["i1", ["Fellowship Hall", "Kitchen"]]]);
    const events = withRooms([
      { id: "i1", name: "Staff meeting", startsAt: "2026-11-24T15:00:00Z", endsAt: "", location: "", allDay: false, day: "11/24/2026", source: "event", rooms: [] },
      { id: "i2", name: "Prayer", startsAt: "2026-11-24T16:00:00Z", endsAt: "", location: "", allDay: false, day: "11/24/2026", source: "event", rooms: [] },
    ], rooms);
    expect(events.map((event) => event.rooms)).toEqual([["Fellowship Hall", "Kitchen"], []]);
    expect(events.every((event) => event.source === "event")).toBe(true);
  });

  it("reads Groups events and skips canceled ones", () => {
    const feeds = groupsFeedIds([{ data: [{ type: "Feed", id: "9", attributes: { feed_type: "groups" } }, { type: "Feed", id: "8", attributes: { feed_type: "registrations" } }] }]);
    expect([...feeds]).toEqual(["9"]);
    const groups = mapGroupEvents([{
      data: [
        { type: "Event", id: "g1", attributes: { name: "Men's breakfast", starts_at: "2026-11-25T13:00:00Z", canceled: false }, relationships: { group: { data: { type: "Group", id: "men" } } } },
        { type: "Event", id: "g2", attributes: { name: "Canceled", starts_at: "2026-11-25T18:00:00Z", canceled: true }, relationships: { group: { data: { type: "Group", id: "men" } } } },
      ],
      included: [{ type: "Group", id: "men", attributes: { name: "Men's group" } }],
    }], today, addUtcDays(today, 7));
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ name: "Men's breakfast", location: "Men's group", source: "group" });
  });
});

describe("Sunday attendance from the Sunday Services check-in", () => {
  // Shaped like Mt Vernon's Planning Center data for Nov 22 and Nov 29, 2026.
  const tuesday = new Date(Date.UTC(2026, 11, 1)); // Tue, Dec 1: last Sunday is Nov 29
  const events: PcoDocument[] = [{
    data: [
      { type: "Event", id: "92682", attributes: { name: "Sunday Services | All Campus" } },
      { type: "Event", id: "92038", attributes: { name: "ZCheck-In Sample" } },
      { type: "Event", id: "51047", attributes: { name: "MV Students | Midweek Service" } },
    ],
  }];
  const time = (id: string, event: string, startsAt: string, regular: number, guest: number, volunteer: number) => ({
    type: "EventTime",
    id,
    attributes: { starts_at: startsAt, regular_count: regular, guest_count: guest, volunteer_count: volunteer, total_count: regular + guest + volunteer },
    relationships: { event: { data: { type: "Event", id: event } } },
  });
  const eventTimes: PcoDocument[] = [{
    data: [
      time("64714628", "92682", "2026-11-29T17:00:00Z", 13, 0, 28),
      time("64861083", "92038", "2026-11-29T17:00:00Z", 1, 0, 0), // a test event on the same Sunday: ignored
      time("64714568", "92682", "2026-11-29T15:00:00Z", 53, 1, 41),
      time("64601813", "51047", "2026-11-26T00:00:00Z", 30, 2, 8), // Wednesday students: ignored
    ],
  }];
  const headcounts: PcoDocument[] = [{
    data: [
      { type: "Headcount", id: "h1", attributes: { total: 216 }, relationships: { event_time: { data: { type: "EventTime", id: "64502396" } }, attendance_type: { data: { type: "AttendanceType", id: "125492" } } } },
      { type: "Headcount", id: "h2", attributes: { total: 101 }, relationships: { event_time: { data: { type: "EventTime", id: "64502436" } }, attendance_type: { data: { type: "AttendanceType", id: "125492" } } } },
      { type: "Headcount", id: "h3", attributes: { total: 12 }, relationships: { event_time: { data: { type: "EventTime", id: "64502396" } }, attendance_type: { data: { type: "AttendanceType", id: "other" } } } },
    ],
    included: [
      { type: "AttendanceType", id: "125492", attributes: { name: "Worship" } },
      { type: "AttendanceType", id: "other", attributes: { name: "Parking team" } },
      // Headcounts bring their own check-in times along, so Nov 22 needs nothing else.
      time("64502396", "92682", "2026-11-22T15:00:00Z", 69, 1, 31),
      time("64502436", "92682", "2026-11-22T17:00:00Z", 17, 4, 15),
    ],
  }];

  it("never fills in Worship with check-ins when the headcount isn't entered", () => {
    const attendance = mapSundayAttendance(headcounts, events, eventTimes, tuesday);
    expect(attendance.eventName).toBe("Sunday Services | All Campus");
    expect(attendance.last.sunday).toBe("11/29/2026");
    expect(attendance.last.worship).toBeNull();
    expect(attendance.last.worshipMissing).toBe(2);
    expect(worshipFigure(attendance.last)).toBe("not entered yet");
  });

  it("uses Planning Center's own check-in counts for kids and volunteers, service by service", () => {
    const { last } = mapSundayAttendance(headcounts, events, eventTimes, tuesday);
    expect(last.services.map((service) => [service.label, service.worship, service.kids, service.volunteers])).toEqual([
      ["9:00 AM", null, 54, 41],
      ["11:00 AM", null, 13, 28],
    ]);
    expect(last.kids).toBe(67);
    expect(last.volunteers).toBe(69);
  });

  it("adds up the Worship headcounts, and only Worship", () => {
    const attendance = mapSundayAttendance(headcounts, events, eventTimes, tuesday);
    const nov22 = attendance.sundays.find((row) => row.sunday === "11/22/2026")!;
    expect(nov22.services.map((service) => service.worship)).toEqual([216, 101]);
    expect(nov22.worship).toBe(317);
    expect(nov22.worshipMissing).toBe(0);
    expect(nov22.kids).toBe(91);
    expect(worshipFigure(nov22)).toBe("317");
  });

  it("says when one service's headcount is still missing", () => {
    const one: PcoDocument[] = [{ ...headcounts[0], data: headcounts[0].data!.slice(0, 1) }];
    const nov22 = mapSundayAttendance(one, events, eventTimes, tuesday).sundays.find((row) => row.sunday === "11/22/2026")!;
    expect(nov22.worship).toBe(216);
    expect(worshipFigure(nov22)).toBe("216 (one service not entered yet)");
  });

  it("shows the same numbers on Home and in Meeting mode", () => {
    const attendance = mapSundayAttendance(headcounts, events, eventTimes, tuesday);
    const home = renderToStaticMarkup(createElement(RecentAttendanceCard, { attendance, sample: false, today: tuesday }));
    expect(home).toContain("From Planning Center Check-Ins: Sunday Services | All Campus.");
    expect(home).toContain("Worship not entered yet");
    expect(home).toContain("Kids 67");
    expect(home).toContain("Volunteers 69");
    expect(home).toContain("Worship: — · — · — · 317 · —"); // a dash until the headcount is entered
    expect(home).not.toContain("from check-ins");
    const meeting = renderToStaticMarkup(createElement(LastSundayCard, { attendance, sample: false }));
    expect(meeting).toContain("9:00 AM");
    expect(meeting).toContain("11:00 AM");
    expect(meeting).toContain("Not entered");
    expect(meeting).toContain("Enter the Worship headcount in Planning Center Check-Ins.");
    expect(meeting).not.toContain("10:30");
  });
});

describe("Planning Center client", () => {
  it("uses live data only in sheets mode when both token values are set", () => {
    expect(shouldUseLivePco({ DATA_MODE: "mock", PCO_APP_ID: "app", PCO_SECRET: secret })).toBe(false);
    expect(shouldUseLivePco({ DATA_MODE: "sheets", PCO_APP_ID: "app", PCO_SECRET: "" })).toBe(false);
    expect(shouldUseLivePco({ DATA_MODE: "sheets", PCO_APP_ID: "app", PCO_SECRET: secret })).toBe(true);
  });

  it("follows the next page on the Planning Center host and retries a rate limit once", async () => {
    const calls: string[] = [];
    let hits = 0;
    const docs = await pcoList("/calendar/v2/event_instances", { per_page: "1" }, {
      appId: "app",
      secret,
      sleep: async () => {},
      fetch: async (url, init) => {
        calls.push(url);
        const header = String((init?.headers as Record<string, string> | undefined)?.Authorization ?? "");
        expect(header.startsWith("Basic ")).toBe(true);
        expect(header).not.toContain(secret);
        expect(url).not.toContain(secret);
        hits += 1;
        if (hits === 1) return jsonResponse({}, 429, { "retry-after": "0" });
        if (url.includes("offset=1")) return jsonResponse({ data: [{ type: "EventInstance", id: "2" }], links: { next: "https://evil.example/steal" } });
        return jsonResponse({ data: [{ type: "EventInstance", id: "1" }], links: { next: "https://api.planningcenteronline.com/calendar/v2/event_instances?offset=1" } });
      },
    });
    expect(docs).toHaveLength(2);
    expect(calls.some((url) => url.includes("evil.example"))).toBe(false);
  });

  it("does not put the token in an error", async () => {
    await expect(pcoList("/check-ins/v2/headcounts", {}, {
      appId: "app",
      secret,
      fetch: async () => jsonResponse({ error: secret }, 401),
    })).rejects.toThrow(/Couldn't load Planning Center/);
    try {
      await pcoList("/check-ins/v2/headcounts", {}, {
        appId: "app",
        secret,
        fetch: async () => jsonResponse({ error: secret }, 401),
      });
    } catch (error) {
      expect((error as Error).message).not.toContain(secret);
    }
  });

  it("reads check-in times alongside a slow headcount, newest first, without walking every room", async () => {
    const env = {
      DATA_MODE: "sheets",
      GOOGLE_SHEET_ID: "sheet",
      GOOGLE_SERVICE_ACCOUNT_JSON: "{}",
      PCO_APP_ID: "app",
      PCO_SECRET: secret,
    };
    let releaseHeadcount: () => void = () => {};
    const headcountGate = new Promise<void>((resolve) => {
      releaseHeadcount = resolve;
    });
    const calls: string[] = [];
    const result = loadRecentAttendance(today, env, {
      appId: "app",
      secret,
      sleep: async () => {},
      fetch: async (url) => {
        calls.push(url);
        if (url.includes("/headcounts")) await headcountGate;
        if (url.includes("/check-ins/v2/events?") || url.endsWith("/events") || url.includes("/check-ins/v2/events?")) {
          return jsonResponse({ data: [{ type: "Event", id: "92682", attributes: { name: "Sunday Services" } }] });
        }
        return jsonResponse({ data: [] });
      },
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls.some((url) => url.includes("/event_times"))).toBe(true);
    expect(calls.some((url) => url.includes("/headcounts"))).toBe(true);
    expect(calls.some((url) => url.includes("/locations") || url.includes("/check_ins"))).toBe(false);
    expect(calls.find((url) => url.includes("/event_times"))).toContain("order=-starts_at");
    releaseHeadcount();
    const attendance = await result;
    expect(attendance.ok).toBe(true);
  });
});

describe("sample Planning Center data", () => {
  it("shows the next 7 days of events with their rooms, and leaves Groups off the home list", () => {
    const events = sampleUpcomingEvents(today);
    expect(events.every((event) => event.name.startsWith("Sample "))).toBe(true);
    expect(homeEvents(events, today).map((event) => event.name)).toEqual(["Sample staff lunch", "Sample staff meeting", "Sample football banquet", "Sample Sunday worship"]);
    expect(homeEvents(events, today).map((event) => event.source)).toEqual(["event", "event", "event", "event"]);
    expect(homeEvents(events, today).map((event) => event.rooms)).toEqual([["Office"], ["Fellowship Hall"], [], ["Kids hallway", "Worship room"]]);
    expect(homeEvents(events, today).some((event) => event.source === "group")).toBe(false);
    expect(homeEvents(events, today).map((event) => event.name)).not.toContain("Sample choir night");
    expect(eventsWithinDays(events, today, 30).map((event) => event.name)).toContain("Sample choir night");
    expect(eventsWithinDays(events, today, 30).map((event) => event.name)).toContain("Sample men's breakfast");
    const attendance = sampleAttendance(today);
    expect(attendance.last.worship).toBeNull();
    expect(attendance.sundays[3].worship).toBe(292);
    expect(attendance.sundays).toHaveLength(6);
    const html = renderToStaticMarkup(createElement(RecentAttendanceCard, { attendance, sample: true, today }));
    // The coming Sunday has no numbers until it happens, so it only shows on a Sunday.
    expect(html).not.toContain("Coming Sunday");
    expect(html).not.toContain("Today so far");
    expect(html).toContain("Last 5 Sundays, oldest to newest");
    expect(html).toContain("Last Sunday");
    expect(html).toContain("Worship not entered yet");
    expect(html).toContain("Kids 67");
    expect(html).not.toContain("This week");
    const sunday = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + ((7 - today.getUTCDay()) % 7)));
    const onSunday = renderToStaticMarkup(createElement(RecentAttendanceCard, { attendance: sampleAttendance(sunday), sample: true, today: sunday }));
    expect(onSunday).toContain("Today so far");
    expect(onSunday).toContain("Last 6 Sundays, oldest to newest");
  });
});
