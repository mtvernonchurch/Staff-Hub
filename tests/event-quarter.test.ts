import { describe, expect, it } from "vitest";
import { chicagoToday, formatUsDate } from "@/lib/domain/dates";
import {
  QUARTERLY_DEADLINE_ALSO_NOTICE,
  QUARTERLY_DEADLINE_NOTICE,
  QUARTERLY_PLAN_NOTE,
  eventDateNotices,
  eventPlanDraft,
  leadTimeNotice,
  quarterSubmissionDeadline,
  quarterlyDeadlineNotice,
  type EventPlanInput,
} from "@/lib/domain/event-plan";

const NOTE =
  "Ministries submit Event Plans for a quarter by the first day of the quarter before it: January 1 for April–June, April 1 for July–September, July 1 for October–December, and October 1 for January–March of the following year. An Easter Bash in April is due by January 1.";

const LATE = "This event is past the quarterly deadline. Raise it at the Monday staff meeting.";

const ALSO = "This event is also past the quarterly deadline.";

const LEAD_4 = "This date is inside the 4-week lead time for a ministry event. Last-minute items go to Monday staff meeting.";

const LEAD_8 = "This date is inside the 8-week lead time for a church-wide or large event. Last-minute items go to Monday staff meeting.";

function input(overrides: Partial<EventPlanInput> = {}): EventPlanInput {
  return {
    name: "Easter Bash",
    lead: "Blake Nguyen",
    scope: "Ministry event",
    startDate: "2027-04-10",
    endDate: "",
    startTime: "10:00",
    endTime: "12:00",
    attendance: "80",
    minors: "Yes",
    purpose: "Families. The next step is to sign up to help.",
    seniorPastor: false,
    pastoralLeadership: false,
    room: true,
    roomNotes: "Fellowship hall.",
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
    volunteers: false,
    volunteerNotes: "",
    registration: false,
    registrationFee: "",
    registrationCap: "",
    registrationNotes: "",
    ...overrides,
  };
}

describe("quarterly event plan deadline", () => {
  it("states the rule, with an Easter Bash in April due by January 1", () => {
    expect(QUARTERLY_PLAN_NOTE).toBe(NOTE);
  });

  it("puts an event in January–March on October 1 of the previous year", () => {
    expect(formatUsDate(quarterSubmissionDeadline("2027-01-01")!)).toBe("10/1/2026");
    expect(formatUsDate(quarterSubmissionDeadline("2027-02-14")!)).toBe("10/1/2026");
    expect(formatUsDate(quarterSubmissionDeadline("2027-03-31")!)).toBe("10/1/2026");
    expect(formatUsDate(quarterSubmissionDeadline("1/15/2027")!)).toBe("10/1/2026");
    expect(formatUsDate(quarterSubmissionDeadline("2028-02-29")!)).toBe("10/1/2027");
  });

  it("uses the first day of the previous quarter for April–December", () => {
    expect(formatUsDate(quarterSubmissionDeadline("2026-12-31")!)).toBe("7/1/2026");
    expect(formatUsDate(quarterSubmissionDeadline("2027-04-01")!)).toBe("1/1/2027");
    expect(formatUsDate(quarterSubmissionDeadline("2027-06-30")!)).toBe("1/1/2027");
    expect(formatUsDate(quarterSubmissionDeadline("2027-07-01")!)).toBe("4/1/2027");
    expect(formatUsDate(quarterSubmissionDeadline("2027-09-30")!)).toBe("4/1/2027");
    expect(formatUsDate(quarterSubmissionDeadline("2027-10-01")!)).toBe("7/1/2027");
    expect(formatUsDate(quarterSubmissionDeadline("2027-12-31")!)).toBe("7/1/2027");
  });

  it("treats the deadline day as on time and the next day as late", () => {
    expect(quarterlyDeadlineNotice("2027-04-12", "2027-01-01")).toBeNull();
    expect(quarterlyDeadlineNotice("2027-04-12", new Date(Date.UTC(2027, 0, 1)))).toBeNull();
    expect(quarterlyDeadlineNotice("2027-04-12", "2027-01-02")).toBe(LATE);
    expect(quarterlyDeadlineNotice("2027-01-20", "2026-10-01")).toBeNull();
    expect(quarterlyDeadlineNotice("2027-01-20", "2026-10-02")).toBe(LATE);
    expect(QUARTERLY_DEADLINE_NOTICE).toBe(LATE);
  });

  it("compares a clock time by the Chicago calendar day the form already uses", () => {
    // 2026-10-02 04:30 UTC is still October 1 in Chicago (CDT, UTC−5).
    const onDeadline = chicagoToday(new Date("2026-10-02T04:30:00Z"));
    expect(formatUsDate(onDeadline)).toBe("10/1/2026");
    expect(quarterlyDeadlineNotice("2027-01-15", onDeadline)).toBeNull();
    const after = chicagoToday(new Date("2026-10-02T05:30:00Z"));
    expect(formatUsDate(after)).toBe("10/2/2026");
    expect(quarterlyDeadlineNotice("2027-01-15", after)).toBe(LATE);
  });

  it("says nothing for a blank or impossible date", () => {
    expect(quarterSubmissionDeadline("")).toBeNull();
    expect(quarterSubmissionDeadline("2027-02-31")).toBeNull();
    expect(quarterlyDeadlineNotice("not a date", "2027-01-02")).toBeNull();
    expect(quarterlyDeadlineNotice("2027-04-12", "nope")).toBeNull();
  });

  it("keeps the lead-time wording and adds the quarter when both apply", () => {
    const march = "2027-03-20";
    expect(leadTimeNotice("Ministry event", "2027-04-05", march)).toBe(LEAD_4);
    expect(eventDateNotices("Ministry event", "2027-04-05", march)).toEqual([LEAD_4, ALSO]);
    expect(QUARTERLY_DEADLINE_ALSO_NOTICE).toBe(ALSO);

    const february = "2027-02-14";
    expect(leadTimeNotice("Church-wide or large event", "2027-04-10", "2027-02-13")).toBeNull();
    expect(eventDateNotices("Church-wide or large event", "2027-04-10", february)).toEqual([LEAD_8, ALSO]);

    expect(leadTimeNotice("Ministry event", "2027-04-10", "2027-01-15")).toBeNull();
    expect(leadTimeNotice("Off-campus / trip with minors", "2027-04-10", "2027-01-15")).toBeNull();
    expect(eventDateNotices("Ministry event", "2027-04-10", "2027-01-15")).toEqual([LATE]);
    expect(eventDateNotices("Ministry event", "2027-04-10", "2026-12-14")).toEqual([]);
  });

  it("does not block a plan whose quarter deadline has passed", () => {
    const today = new Date(Date.UTC(2027, 0, 15));
    expect(quarterlyDeadlineNotice("2027-04-10", today)).toBe(LATE);
    const draft = eventPlanDraft(input(), today);
    expect(draft.name).toBe("Easter Bash");
    expect(draft.startDate).toBe("4/10/2027");
  });
});
