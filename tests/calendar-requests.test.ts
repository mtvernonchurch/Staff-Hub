import { describe, expect, it } from "vitest";
import { MemoryStore } from "@/lib/data/memory-store";
import { createSeed } from "@/lib/data/mock-data";
import { calendarRequestDraft, calendarSummary, clockLabel, type CalendarRequestInput } from "@/lib/domain/calendar-request";
import { allowedRequestStatuses } from "@/lib/domain/permissions";
import { deskRows, waitingOnRequest } from "@/lib/domain/request-desk";
import { noticesFor, type HubEvent } from "@/lib/notify/events";
import { mapRoomNames } from "@/lib/pco/map";
import { setCalendarOwner } from "@/lib/services/desk";
import { createCalendarRequest, createRequest, updateRequest } from "@/lib/services/hub";

const today = new Date(Date.UTC(2026, 10, 30)); // Mon, Nov 30, 2026
const seed = createSeed(today);
const person = (name: string) => seed.staff.find((row) => row.name === name)!;
const avery = person("Avery Quinn"); // admin
const blake = person("Blake Nguyen"); // staff
const harper = person("Harper Diaz"); // admin director, the sample calendar owner

function recorder() {
  const events: HubEvent[] = [];
  return { events, notify: (event: HubEvent) => void events.push(event) };
}

const base: CalendarRequestInput = {
  type: "Room reservation",
  title: "Student lock-in",
  date: "2026-12-11",
  allDay: false,
  start: "18:00",
  end: "23:30",
  rooms: ["Fellowship Hall"],
  otherRoom: "",
  repeats: "Just once",
  publicCalendar: "Not sure",
  setup: "",
  notes: "",
};

describe("calendar request write-up", () => {
  it("reads like a note to the calendar owner", () => {
    const draft = calendarRequestDraft({ ...base, rooms: ["Fellowship Hall", "Kids hallway"], otherRoom: "kitchen, fellowship hall", setup: "6 tables" }, today);
    expect(draft.title).toBe("Student lock-in");
    expect(draft.neededBy).toBe("12/11/2026");
    expect(draft.details).toBe(
      ["Type: Room reservation", "When: Fri, Dec 11, 6:00 PM to 11:30 PM", "Rooms: Fellowship Hall, Kids hallway, kitchen", "Setup: 6 tables"].join("\n"),
    );
  });

  it("asks about the public calendar only for new events, and notes repeats", () => {
    const draft = calendarRequestDraft({ ...base, type: "Churchwide event", rooms: [], allDay: true, start: "", end: "", repeats: "Every week", publicCalendar: "Yes" }, today);
    expect(draft.details).toBe(
      ["Type: Churchwide event", "When: Fri, Dec 11, all day", "Repeats: Every week", "Rooms: None picked", "Public calendar: Yes"].join("\n"),
    );
  });

  it("turns 24-hour times into plain ones", () => {
    expect(clockLabel("00:05")).toBe("12:05 AM");
    expect(clockLabel("12:00")).toBe("12:00 PM");
    expect(clockLabel("17:30")).toBe("5:30 PM");
  });

  it("stops requests that are missing what the calendar needs", () => {
    expect(() => calendarRequestDraft({ ...base, type: "Something" }, today)).toThrow(/what kind/);
    expect(() => calendarRequestDraft({ ...base, title: " " }, today)).toThrow(/room for/);
    expect(() => calendarRequestDraft({ ...base, type: "Ministry event", title: " " }, today)).toThrow(/called/);
    expect(() => calendarRequestDraft({ ...base, date: "" }, today)).toThrow(/Pick the date/);
    expect(() => calendarRequestDraft({ ...base, date: "2026-11-29" }, today)).toThrow(/already passed/);
    expect(() => calendarRequestDraft({ ...base, start: "" }, today)).toThrow(/start and end time/);
    expect(() => calendarRequestDraft({ ...base, end: "17:00" }, today)).toThrow(/after the start/);
    expect(() => calendarRequestDraft({ ...base, rooms: [] }, today)).toThrow(/Pick the room you need/);
    expect(() => calendarRequestDraft({ ...base, type: "Change or cancel", rooms: [] }, today)).toThrow(/what is changing/);
  });

  it("allows today", () => {
    expect(calendarRequestDraft({ ...base, date: "2026-11-30" }, today).neededBy).toBe("11/30/2026");
  });

  it("sums up for an alert", () => {
    const { details } = calendarRequestDraft(base, today);
    expect(calendarSummary(details)).toBe("Room reservation, Fri, Dec 11, 6:00 PM to 11:30 PM. Fellowship Hall");
  });
});

describe("calendar requests", () => {
  it("go to the calendar owner, with an alert that says when and where", async () => {
    const store = new MemoryStore(createSeed(today));
    const { events, notify } = recorder();
    const row = await createCalendarRequest({ store, actor: blake, notify, today }, base);
    expect(row.needed).toBe("Calendar");
    expect(row.assignedTo).toBe("Harper Diaz");
    expect(row.neededBy).toBe("12/11/2026");
    const notices = noticesFor(events[0], blake, seed.staff);
    expect(notices.map((notice) => notice.name)).toEqual(["Harper Diaz"]);
    expect(notices[0].title).toBe("Calendar request: Student lock-in");
    expect(notices[0].body).toBe("From Blake Nguyen. Room reservation, Fri, Dec 11, 6:00 PM to 11:30 PM. Fellowship Hall");
  });

  it("go to the admins when no one is set", async () => {
    const data = createSeed(today);
    data.settings = data.settings.filter((row) => row.key !== "Calendar Owner");
    const store = new MemoryStore(data);
    const { events, notify } = recorder();
    const row = await createCalendarRequest({ store, actor: blake, notify, today }, base);
    expect(row.assignedTo).toBe("");
    expect(noticesFor(events[0], blake, seed.staff).map((notice) => notice.name).sort()).toEqual(["Avery Quinn", "Harper Diaz"]);
  });

  it("can't be slipped in through the general request form", async () => {
    const store = new MemoryStore(createSeed(today));
    await expect(
      createRequest({ store, actor: blake, today }, { title: "Lock-in", details: "Friday", neededBy: "2026-12-11", link: "", channels: ["Calendar"] }),
    ).rejects.toThrow(/Choose at least one/);
  });

  it("are marked Done once they're on the calendar, and the person who asked hears about it", async () => {
    const store = new MemoryStore(createSeed(today));
    const row = await createCalendarRequest({ store, actor: blake, today }, base);
    expect(allowedRequestStatuses(harper, row)).toEqual(["Done", "Declined"]);
    expect(allowedRequestStatuses(blake, row)).toEqual(["Withdrawn"]);
    const { events, notify } = recorder();
    await updateRequest({ store, actor: harper, notify, today }, row.id, { status: "Done" });
    const done = (await store.getRequest(row.id))!;
    expect(done.status).toBe("Done");
    expect(allowedRequestStatuses(harper, done)).toEqual([]);
    const notices = noticesFor(events[0], harper, seed.staff);
    expect(notices.map((notice) => notice.name)).toEqual(["Blake Nguyen"]);
    expect(notices[0].title).toBe("On the calendar: Student lock-in");
    expect(notices[0].body).toBe("Harper Diaz put it on the Planning Center calendar.");
  });

  it("tell the person who asked when one is declined", async () => {
    const store = new MemoryStore(createSeed(today));
    const row = await createCalendarRequest({ store, actor: blake, today }, base);
    const { events, notify } = recorder();
    await updateRequest({ store, actor: harper, notify, today }, row.id, { status: "Declined" });
    const notices = noticesFor(events[0], harper, seed.staff);
    expect(notices[0].title).toBe("Calendar request declined: Student lock-in");
    expect(notices[0].body).toBe("Ask Harper Diaz for the reason.");
  });

  it("wait on the calendar owner, not every admin, and show the event date", async () => {
    const store = new MemoryStore(createSeed(today));
    const row = await createCalendarRequest({ store, actor: blake, today }, base);
    expect(waitingOnRequest(harper, row)).toBe(true);
    expect(waitingOnRequest(avery, row)).toBe(false);
    expect(waitingOnRequest(blake, row)).toBe(false);
    const [desk] = deskRows([row], [], [], today);
    expect(desk.kind).toBe("calendar");
    expect(desk.when).toBe("on Fri, Dec 11");
    expect(desk.shortNotice).toBe(false);
    expect(waitingOnRequest(harper, { ...row, status: "Done" })).toBe(false);
  });

  it("can only have their owner changed by an admin", async () => {
    const store = new MemoryStore(createSeed(today));
    await expect(setCalendarOwner({ store, actor: blake, today }, "Blake Nguyen")).rejects.toThrow(/Only an admin/);
    await setCalendarOwner({ store, actor: avery, today }, "Dana Ruiz");
    const row = await createCalendarRequest({ store, actor: blake, today }, base);
    expect(row.assignedTo).toBe("Dana Ruiz");
  });
});

describe("Planning Center rooms", () => {
  it("lists rooms A to Z and leaves out equipment", () => {
    const names = mapRoomNames([
      {
        data: [
          { type: "Resource", id: "1", attributes: { kind: "Room", name: "Worship Center" } },
          { type: "Resource", id: "2", attributes: { kind: "Resource", name: "Projector" } },
          { type: "Resource", id: "3", attributes: { kind: "Room", name: "Fellowship  Hall" } },
          { type: "Resource", id: "4", attributes: { kind: "Room", name: "Fellowship Hall" } },
        ],
      },
    ]);
    expect(names).toEqual(["Fellowship Hall", "Worship Center"]);
  });
});
