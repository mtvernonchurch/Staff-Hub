import { describe, expect, it } from "vitest";
import type { ActionItem, CareNote, Meeting, MinistryUpdate } from "@/lib/data/types";
import { buildMeetingPrint, isMeetingPrintable } from "@/lib/domain/meeting-print";

const today = new Date(Date.UTC(2026, 11, 14));

function meeting(overrides: Partial<Meeting> = {}): Meeting {
  return {
    id: "mtg_monday",
    date: "12/14/2026",
    time: "1:00 PM",
    title: "Weekly Staff Meeting",
    status: "Upcoming",
    attendees: "Avery Quinn, Harper Diaz",
    notesBy: "Harper Diaz",
    prayer: "Safe travel.",
    wins: "The lobby team was full.",
    speaker: "Avery Quinn",
    host: "Jordan Blake",
    lookahead: "Office closed Friday.",
    care: "A few families are out of town.",
    notes: "Jordan confirms the lobby team by Saturday.",
    ...overrides,
  };
}

function task(overrides: Partial<ActionItem> = {}): ActionItem {
  return {
    id: "ai_lobby",
    action: "Confirm the Sunday lobby team",
    owner: "Jordan Blake",
    due: "12/16/2026",
    status: "Open",
    meetingId: "mtg_monday",
    update: "",
    created: "12/14/2026",
    completedOn: "",
    ministry: "",
    ...overrides,
  };
}

function care(overrides: Partial<CareNote> = {}): CareNote {
  return {
    id: "care_call",
    meetingId: "mtg_monday",
    person: "the Parker family",
    action: "Call",
    custom: "",
    details: "They asked for a check-in this week.",
    assignee: "Blake Nguyen",
    done: false,
    actionItemId: "ai_care_call",
    ...overrides,
  };
}

const update: MinistryUpdate = {
  id: "upd_kids",
  meetingId: "mtg_monday",
  ministry: "Kids",
  lead: "Casey Brooks",
  update: "Hallway felt settled.",
  comingUp: "Pageant rehearsal.",
  need: "One more greeter.",
  submittedBy: "Casey Brooks",
  submittedOn: "12/14/2026",
};

describe("which meetings can be printed", () => {
  it("prints a meeting the recorder marked complete", () => {
    expect(isMeetingPrintable(meeting({ status: "Done" }), today)).toBe(true);
  });

  it("prints a past meeting from the archive even when it was never marked complete", () => {
    expect(isMeetingPrintable(meeting({ date: "12/7/2026", status: "Upcoming" }), today)).toBe(true);
  });

  it("does not print today's meeting while it is still in progress", () => {
    expect(isMeetingPrintable(meeting({ status: "Upcoming" }), today)).toBe(false);
  });

  it("does not print a meeting that has not happened yet", () => {
    expect(isMeetingPrintable(meeting({ date: "12/21/2026", status: "Upcoming" }), today)).toBe(false);
  });
});

describe("what a printed meeting includes", () => {
  const input = {
    meeting: meeting({ status: "Done" }),
    tasks: [
      task(),
      task({ id: "ai_care_call", action: "Care note: Call for the Parker family", owner: "Blake Nguyen", due: "" }),
    ],
    careNotes: [care()],
    updates: [update],
  };

  it("includes the date, attendees, notes, and action items with owners and due dates", () => {
    const printed = buildMeetingPrint({ ...input, includeCare: false });
    expect(printed.title).toBe("Weekly Staff Meeting");
    expect(printed.when).toContain("Dec 14");
    expect(printed.when).toContain("1:00 PM");
    expect(printed.attendees).toBe("Avery Quinn, Harper Diaz");
    expect(printed.recordedBy).toBe("Harper Diaz");
    expect(printed.notes).toBe("Jordan confirms the lobby team by Saturday.");
    expect(printed.tasks).toEqual([
      { action: "Confirm the Sunday lobby team", owner: "Jordan Blake", due: "12/16/2026", status: "Open" },
    ]);
    expect(printed.updates.map((row) => row.ministry)).toEqual(["Kids"]);
  });

  it("leaves care notes off unless someone asks to include them", () => {
    const printed = buildMeetingPrint({ ...input, includeCare: false });
    expect(printed.careNotes).toEqual([]);
    expect(printed.careUpdate).toBe("");
    expect(printed.tasks.map((row) => row.action).join(" ")).not.toContain("Parker");
  });

  it("includes care notes when asked, and does not list those tasks a second time", () => {
    const printed = buildMeetingPrint({ ...input, includeCare: true });
    expect(printed.careUpdate).toBe("A few families are out of town.");
    expect(printed.careNotes).toEqual([
      {
        label: "Call for the Parker family",
        assignee: "Blake Nguyen",
        details: "They asked for a check-in this week.",
        done: false,
      },
    ]);
    expect(printed.tasks).toHaveLength(1);
    expect(printed.tasks[0]?.action).toBe("Confirm the Sunday lobby team");
  });

  it("omits attendees when none were written down", () => {
    const printed = buildMeetingPrint({
      ...input,
      meeting: meeting({ status: "Done", attendees: "   " }),
      includeCare: false,
    });
    expect(printed.attendees).toBe("");
  });
});
