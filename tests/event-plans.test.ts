import { describe, expect, it } from "vitest";
import { MemoryStore } from "@/lib/data/memory-store";
import { createSeed } from "@/lib/data/mock-data";
import { SheetsStore } from "@/lib/data/sheets-store";
import type { SheetsApi } from "@/lib/sheets/api";
import { columnIndex } from "@/lib/sheets/codec";
import { COLUMNS } from "@/lib/sheets/schema";
import { addUtcDays, formatUsDate } from "@/lib/domain/dates";
import {
  EVENT_STAGES,
  eventPlanDraft,
  eventPlanWaiting,
  eventWhen,
  flaggedNeeds,
  leadTimeNotice,
  type EventPlanInput,
} from "@/lib/domain/event-plan";
import { noticesFor, type HubEvent } from "@/lib/notify/events";
import { createEventPlan, updateEventPlan } from "@/lib/services/event-plans";

const today = new Date(Date.UTC(2026, 11, 7));
const seed = createSeed(today);
const person = (name: string) => seed.staff.find((row) => row.name === name)!;
const blake = person("Blake Nguyen");
const avery = person("Avery Quinn");
const harper = person("Harper Diaz");
const casey = person("Casey Brooks");
const dana = person("Dana Ruiz");

function recorder() {
  const events: HubEvent[] = [];
  return { events, notify: (event: HubEvent) => void events.push(event) };
}

function input(overrides: Partial<EventPlanInput> = {}): EventPlanInput {
  return {
    name: "Student Night",
    lead: "Blake Nguyen",
    scope: "Ministry event",
    startDate: "2027-01-20",
    endDate: "",
    startTime: "18:00",
    endTime: "21:00",
    attendance: "80",
    minors: "Yes",
    purpose: "Students in grades 6–12. The next step is to sign up for the retreat.",
    seniorPastor: false,
    pastoralLeadership: false,
    room: true,
    roomNotes: "Student room, chairs in a circle.",
    production: false,
    productionNotes: "",
    childcare: false,
    childcareAges: "",
    security: false,
    securityNotes: "",
    food: false,
    foodNotes: "",
    budget: false,
    estimatedCost: "",
    budgetNotes: "",
    volunteers: true,
    volunteerNotes: "4 leaders and 1 host.",
    registration: false,
    registrationFee: "",
    registrationCap: "",
    registrationNotes: "",
    ...overrides,
  };
}

describe("event plan draft", () => {
  it("writes a one-day plan and keeps a short date as a notice, not a block", () => {
    const draft = eventPlanDraft(input(), today);
    expect(draft.startDate).toBe("1/20/2027");
    expect(draft.endDate).toBe("1/20/2027");
    expect(draft.startTime).toBe("6:00 PM");
    expect(draft.endTime).toBe("9:00 PM");
    expect(draft.attendance).toBe("80");
    expect(eventWhen(draft)).toBe("Wed, Jan 20 · 6:00 PM–9:00 PM");
    expect(flaggedNeeds(draft)).toEqual(["Room", "Volunteers"]);
    expect(leadTimeNotice("Ministry event", "2027-01-03", today)).toMatch(/4-week lead time/);
    expect(leadTimeNotice("Ministry event", "2027-01-03", today)).toMatch(/Monday staff meeting/);
    expect(leadTimeNotice("Ministry event", "2027-01-04", today)).toBeNull();
    expect(leadTimeNotice("Off-campus / trip with minors", "2026-12-20", today)).toMatch(/an off-campus trip/);
  });

  it("keeps a multi-day range and the off-campus trip rules", () => {
    const draft = eventPlanDraft(
      input({
        scope: "Off-campus / trip with minors",
        startDate: "2027-02-20",
        endDate: "2027-02-22",
        startTime: "09:00",
        endTime: "14:00",
        minors: "Yes",
        childcare: true,
        childcareAges: "Grades 1–5",
      }),
      today,
    );
    expect(draft.endDate).toBe("2/22/2027");
    expect(eventWhen(draft)).toBe("Sat, Feb 20–Mon, Feb 22 · 9:00 AM–2:00 PM");
    expect(leadTimeNotice(draft.scope, draft.startDate, today)).toBeNull();
    expect(() => eventPlanDraft(input({ scope: "Off-campus / trip with minors", minors: "No" }), today)).toThrow(/minors/);
  });

  it("rejects a past date, a missing room, and children's details left out of childcare", () => {
    expect(() => eventPlanDraft(input({ startDate: "2026-12-01" }), today)).toThrow(/already passed/);
    expect(() => eventPlanDraft(input({ room: true, roomNotes: "  " }), today)).toThrow(/room be set/);
    expect(() => eventPlanDraft(input({ childcare: true, childcareAges: "" }), today)).toThrow(/age groups/);
    expect(() => eventPlanDraft(input({ volunteers: true, volunteerNotes: "" }), today)).toThrow(/head count/);
    expect(() => eventPlanDraft(input({ budget: true, estimatedCost: "" }), today)).toThrow(/estimated cost/);
  });
});

describe("event board", () => {
  it("seeds one fictional plan in each stage", () => {
    expect(seed.eventPlans.map((plan) => plan.status).sort()).toEqual([...EVENT_STAGES].sort());
    expect(seed.eventPlans.map((plan) => plan.lead)).toEqual([
      "Blake Nguyen",
      "Avery Quinn",
      "Casey Brooks",
      "Dana Ruiz",
      "Jordan Blake",
    ]);
    expect(seed.eventPlans.some((plan) => /steven|heather|mt vernon staff/i.test(plan.name))).toBe(false);
  });

  it("sends a new plan to admins and lets any staff member move the stage", async () => {
    const store = new MemoryStore(createSeed(today));
    const { events, notify } = recorder();
    const row = await createEventPlan({ store, actor: blake, notify, today }, input({ lead: "Casey Brooks" }));
    expect(row.status).toBe("Submitted / Needs Approval");
    expect(row.requestedBy).toBe("Blake Nguyen");
    expect(row.lead).toBe("Casey Brooks");
    expect((await store.listEventPlans()).some((plan) => plan.id === row.id)).toBe(true);
    const created = noticesFor(events[0], blake, seed.staff);
    expect(created.map((notice) => notice.name).sort()).toEqual(["Avery Quinn", "Casey Brooks", "Harper Diaz"]);
    expect(created[0].path).toBe(`/requests/events/${row.id}`);

    expect(eventPlanWaiting(row, avery)).toBe(true);
    expect(eventPlanWaiting(row, blake)).toBe(false);

    const booked = await updateEventPlan({ store, actor: harper, notify, today }, row.id, {
      ...input({ lead: "Casey Brooks" }),
      status: "Approved / Booking",
      thankTeam: false,
      receiptsIn: false,
      recapSaved: false,
    });
    expect(booked.status).toBe("Approved / Booking");
    const moved = noticesFor(events[1], harper, seed.staff);
    expect(moved.map((notice) => notice.name)).toContain("Casey Brooks");
    expect(moved[0].title).toMatch(/approved/i);

    await updateEventPlan({ store, actor: casey, notify, today }, row.id, {
      ...input({ lead: "Casey Brooks" }),
      status: "Approved / Booking",
      thankTeam: true,
      receiptsIn: false,
      recapSaved: false,
    });
    expect(events).toHaveLength(2);
    const saved = await store.getEventPlan(row.id);
    expect(saved?.thankTeam).toBe(true);
  });

  it("lets a past wrap-up stay editable and marks a cancel", async () => {
    const store = new MemoryStore(createSeed(today));
    const brunch = (await store.listEventPlans()).find((plan) => plan.id === "evt_brunch")!;
    expect(eventPlanWaiting(brunch, dana)).toBe(true);
    expect(eventPlanWaiting(brunch, avery)).toBe(false);
    const { events, notify } = recorder();
    const canceled = await updateEventPlan({ store, actor: dana, notify, today }, brunch.id, {
      ...input({
        name: brunch.name,
        lead: brunch.lead,
        startDate: formatUsDate(addUtcDays(today, -12)),
        startTime: "10:00",
        endTime: "12:00",
        minors: "No",
        roomNotes: brunch.roomNotes,
        food: true,
        foodNotes: brunch.foodNotes,
        volunteers: true,
        volunteerNotes: brunch.volunteerNotes,
      }),
      status: "Canceled",
      thankTeam: true,
      receiptsIn: true,
      recapSaved: true,
    });
    expect(canceled.status).toBe("Canceled");
    expect(noticesFor(events[0], dana, seed.staff).some((notice) => /canceled/i.test(notice.title))).toBe(true);
    expect(noticesFor(events[0], dana, seed.staff)[0].body).toMatch(/Administrative Director/);
  });
});

class FakeSheets implements SheetsApi {
  writes: { type: string; tab?: string }[] = [];
  constructor(public grids: Record<string, string[][]>) {}
  async get(tab: string) {
    const grid = this.grids[tab];
    if (!grid) throw new Error(`missing ${tab}`);
    return grid.map((row) => [...row]);
  }
  async appendRows(tab: string, rows: string[][]) {
    this.writes.push({ type: "append", tab });
    this.grids[tab].push(...rows.map((row) => [...row]));
  }
  async ensureTab(tab: string, headers: string[]) {
    if (!this.grids[tab]) this.grids[tab] = [[...headers]];
    this.writes.push({ type: "ensure", tab });
  }
  async deleteRow() {}
  async updateCells(updates: { range: string; value: string }[]) {
    this.writes.push({ type: "update" });
    for (const update of updates) {
      const match = /^'((?:[^']|'')*)'!([A-Z]+)(\d+)$/.exec(update.range);
      if (!match) throw new Error(`bad range ${update.range}`);
      const tab = match[1].replace(/''/g, "'");
      const column = columnIndex(match[2]);
      const rowIndex = Number(match[3]) - 1;
      const row = this.grids[tab][rowIndex] ?? [];
      row[column] = update.value;
      this.grids[tab][rowIndex] = row;
    }
  }
}

describe("event plan sheet", () => {
  it("creates the Event Plans tab and round-trips a row", async () => {
    const fake = new FakeSheets({});
    const store = new SheetsStore(fake);
    await store.createEventPlan({
      id: "evt_sheet",
      name: "Sample Night",
      lead: "Blake Nguyen",
      requestedBy: "Blake Nguyen",
      scope: "Ministry event",
      startDate: "1/20/2027",
      endDate: "1/20/2027",
      startTime: "6:00 PM",
      endTime: "9:00 PM",
      attendance: "80",
      minors: "Yes",
      purpose: "Students. Sign up for the retreat.",
      seniorPastor: false,
      pastoralLeadership: true,
      room: true,
      roomNotes: "Student room",
      production: false,
      productionNotes: "",
      childcare: true,
      childcareAges: "Grades 6–12",
      security: false,
      securityNotes: "",
      food: false,
      foodNotes: "",
      budget: true,
      estimatedCost: "400",
      budgetNotes: "",
      volunteers: false,
      volunteerNotes: "",
      registration: false,
      registrationFee: "",
      registrationCap: "",
      registrationNotes: "",
      status: "Submitted / Needs Approval",
      thankTeam: false,
      receiptsIn: false,
      recapSaved: false,
      created: "12/7/2026",
      updated: "12/7/2026",
    });
    expect(fake.grids["Event Plans"][0]).toEqual([...COLUMNS.eventPlans]);
    const [saved] = await store.listEventPlans();
    expect(saved.id).toBe("evt_sheet");
    expect(saved.pastoralLeadership).toBe(true);
    expect(saved.room).toBe(true);
    expect(saved.childcareAges).toBe("Grades 6–12");
    expect(saved.budget).toBe(true);
    expect(saved.production).toBe(false);
    await store.updateEventPlan("evt_sheet", { status: "Canceled", updated: "12/8/2026" });
    expect((await store.getEventPlan("evt_sheet"))?.status).toBe("Canceled");
  });
});
