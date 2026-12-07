import { describe, expect, it } from "vitest";
import { meetingLabel, splitMeetings, upcomingMonday, formatUsDate } from "@/lib/domain/dates";
import { pickMondayMeeting } from "@/lib/domain/view";
import type { Meeting } from "@/lib/data/types";

function meeting(id: string, date: string, status = "Upcoming"): Meeting {
  return {
    id,
    date,
    title: "Weekly Staff Meeting",
    status,
    attendees: "",
    notesBy: "",
    prayer: "",
    wins: "",
    speaker: "",
    host: "",
    lookahead: "",
    care: "",
    notes: "",
  };
}

// Sunday, December 6, 2026
const sunday = new Date(Date.UTC(2026, 11, 6));

describe("meeting labels", () => {
  it("never calls a past meeting Upcoming", () => {
    expect(meetingLabel(meeting("a", "11/30/2026"), sunday)).toBe("Past");
    expect(meetingLabel(meeting("b", "12/7/2026"), sunday)).toBe("Upcoming");
    expect(meetingLabel(meeting("c", "12/6/2026"), sunday)).toBe("Today");
    expect(meetingLabel(meeting("d", "11/30/2026", "Done"), sunday)).toBe("Done");
  });

  it("puts later meetings first and past meetings newest first", () => {
    const rows = [meeting("old", "11/17/2026"), meeting("last", "11/30/2026"), meeting("next", "12/7/2026"), meeting("later", "12/14/2026")];
    const { upcoming, past } = splitMeetings(rows, sunday);
    expect(upcoming.map((row) => row.id)).toEqual(["next", "later"]);
    expect(past.map((row) => row.id)).toEqual(["last", "old"]);
  });

  it("This Monday is the coming Monday, not the one that just passed", () => {
    expect(formatUsDate(upcomingMonday(sunday))).toBe("12/7/2026");
    const rows = [meeting("last", "11/30/2026"), meeting("next", "12/7/2026")];
    expect(pickMondayMeeting(rows, sunday)?.id).toBe("next");
    expect(pickMondayMeeting([meeting("last", "11/30/2026")], sunday)).toBeNull();
  });
});
