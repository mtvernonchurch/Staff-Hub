import { describe, expect, it } from "vitest";
import { MemoryStore } from "@/lib/data/memory-store";
import { createSeed } from "@/lib/data/mock-data";
import type { TimeAway } from "@/lib/data/types";
import { deskRows } from "@/lib/domain/request-desk";
import { timeOffEvent, type TimeOffCalendar } from "@/lib/domain/time-off-calendar";
import { HubError } from "@/lib/hub-error";
import { noticesFor, type HubEvent } from "@/lib/notify/events";
import { addTimeAwayToCalendar, createTimeAway, decideTimeAway, noteTimeAway, resendTimeAway } from "@/lib/services/desk";

const today = new Date(Date.UTC(2026, 11, 8)); // Tue, Dec 8, 2026
const seed = createSeed(today);
const person = (name: string) => seed.staff.find((row) => row.name === name)!;
const avery = person("Avery Quinn"); // admin
const blake = person("Blake Nguyen"); // staff

const input = { kind: "PTO/vacation", start: "2026-12-28", end: "2026-12-30", halfDay: false, notes: "Family trip", coverage: "" };

function setup() {
  const store = new MemoryStore(createSeed(today));
  const events: HubEvent[] = [];
  const added: TimeAway[] = [];
  const calendar: TimeOffCalendar = { addTimeOff: async (row) => { added.push(row); return `event-${row.id}`; } };
  const notify = (event: HubEvent) => void events.push(event);
  const as = (actor: typeof avery) => ({ store, actor, today, notify, calendar });
  const read = async (id: string) => (await store.listTimeAway()).find((row) => row.id === id)!;
  return { store, events, added, as, read };
}

describe("Time away approval", () => {
  it("goes on the Staff Time Off calendar once approved", async () => {
    const { as, read, added } = setup();
    const row = await createTimeAway(as(blake), input);
    const result = await decideTimeAway(as(avery), row.id, "Approved");
    expect(result).toEqual({ added: true });
    expect(added.map((item) => item.id)).toEqual([row.id]);
    const saved = await read(row.id);
    expect(saved.status).toBe("Approved");
    expect(saved.calendarEvent).toBe(`event-${row.id}`);
  });

  it("stays approved when the calendar refuses, and can be added later", async () => {
    const { store, as, read } = setup();
    const row = await createTimeAway(as(blake), input);
    const refusing: TimeOffCalendar = { addTimeOff: async () => { throw new HubError("Share it with the hub."); } };
    const result = await decideTimeAway({ ...as(avery), calendar: refusing }, row.id, "Approved");
    expect(result).toEqual({ added: false, problem: "Share it with the hub." });
    expect((await read(row.id)).status).toBe("Approved");
    expect((await read(row.id)).calendarEvent).toBeFalsy();

    expect(await addTimeAwayToCalendar(as(avery), row.id)).toEqual({ added: true });
    expect((await read(row.id)).calendarEvent).toBe(`event-${row.id}`);
    // A second try doesn't add it twice.
    const again = await addTimeAwayToCalendar({ store, actor: avery, today, calendar: refusing }, row.id);
    expect(again).toEqual({ added: true });
    await expect(addTimeAwayToCalendar(as(blake), row.id)).rejects.toThrow(/approver or an admin/);
  });

  it("isn't added to the calendar when denied", async () => {
    const { as, added } = setup();
    const row = await createTimeAway(as(blake), input);
    expect(await decideTimeAway(as(avery), row.id, "Denied")).toEqual({ added: false });
    expect(added).toHaveLength(0);
  });

  it("can go back with a note, be changed and sent again, then approved", async () => {
    const { as, read, events, added } = setup();
    const row = await createTimeAway(as(blake), input);

    await noteTimeAway(as(avery), row.id, "Can you check who's covering Sunday?");
    let saved = await read(row.id);
    expect(saved.status).toBe("Needs changes");
    expect(saved.approverNote).toBe("Can you check who's covering Sunday?");
    const noted = noticesFor(events.at(-1)!, avery, seed.staff);
    expect(noted.map((notice) => notice.name)).toEqual([blake.name]);
    expect(noted[0].title).toBe("Note on your time away from Avery Quinn");

    // While it's back with Blake, it waits on him, not the approver.
    let [desk] = deskRows([], [], [saved], today);
    expect(desk.waitingOn(blake)).toBe(true);
    expect(desk.waitingOn(avery)).toBe(false);
    expect(desk.handler).toBe("Waiting on Blake Nguyen");
    expect(desk.finished).toBe(false);
    await expect(decideTimeAway(as(avery), row.id, "Approved")).rejects.toThrow(/went back to Blake Nguyen/);

    await resendTimeAway(as(blake), row.id, { ...input, end: "2026-12-29", coverage: "Dana Ruiz" });
    saved = await read(row.id);
    expect(saved.status).toBe("Pending");
    expect(saved.coverage).toBe("Dana Ruiz");
    expect(saved.end).toBe("12/29/2026");
    const resent = noticesFor(events.at(-1)!, blake, seed.staff);
    expect(resent.map((notice) => notice.name)).toContain(avery.name);
    expect(resent[0].title).toBe("Time away updated: Blake Nguyen");
    [desk] = deskRows([], [], [saved], today);
    expect(desk.waitingOn(avery)).toBe(true);

    await decideTimeAway(as(avery), row.id, "Approved");
    expect(added).toHaveLength(1);
    expect(added[0].end).toBe("12/29/2026");
  });

  it("only lets the approver add a note, and only the person who asked send it again", async () => {
    const { as } = setup();
    const row = await createTimeAway(as(blake), input);
    await expect(noteTimeAway(as(blake), row.id, "Hmm")).rejects.toThrow(/Someone else approves/);
    await expect(noteTimeAway(as(avery), row.id, "   ")).rejects.toThrow(/Write a note/);
    await expect(resendTimeAway(as(blake), row.id, input)).rejects.toThrow(/isn't waiting on changes/);
    await noteTimeAway(as(avery), row.id, "Different dates?");
    await expect(resendTimeAway(as(avery), row.id, input)).rejects.toThrow(/Only the person who asked/);
  });
});

describe("The Staff Time Off calendar event", () => {
  it("is all day, says who is out but not why, and ends the day after", () => {
    const event = timeOffEvent(
      { id: "away1", requestedBy: "Blake Nguyen", kind: "Sick", start: "12/28/2026", end: "12/30/2026", halfDay: false, notes: "Flu", coverage: "Dana Ruiz", status: "Approved", created: "" },
      "https://staff.mtvernon.church",
    );
    expect(event.summary).toBe("Blake Nguyen is out");
    expect(event.start).toEqual({ date: "2026-12-28" });
    expect(event.end).toEqual({ date: "2026-12-31" });
    expect(event.description).toContain("Dana Ruiz is covering.");
    expect(event.description).toContain("https://staff.mtvernon.church/requests/away/away1");
    expect(JSON.stringify(event)).not.toMatch(/Sick|Flu/);
  });

  it("marks a half day", () => {
    const event = timeOffEvent(
      { id: "away2", requestedBy: "Blake Nguyen", kind: "Personal", start: "12/28/2026", end: "12/28/2026", halfDay: true, notes: "", coverage: "", status: "Approved", created: "" },
      "https://staff.mtvernon.church",
    );
    expect(event.summary).toBe("Blake Nguyen is out (half day)");
    expect(event.end).toEqual({ date: "2026-12-29" });
  });
});
