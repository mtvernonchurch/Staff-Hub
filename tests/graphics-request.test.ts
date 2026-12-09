import { describe, expect, it } from "vitest";
import { graphicsRequestDraft, graphicsRequestSubject } from "@/lib/domain/graphics-request";
import { HubError } from "@/lib/hub-error";

const filled = {
  name: "Blake Nguyen",
  email: "blake@mtvernon.church",
  ministry: "Students",
  event: "Jingle Jam",
  purpose: "A square post and a Sunday slide",
  eventDate: "2026-12-06",
  eventTime: "4:00 PM",
  location: "Worship room",
  placements: ["The Weekly", "Sunday slides"],
  wording: "Come sing at 4 PM.",
  neededBy: "2026-12-01",
  links: "https://mtvernon.church",
  notes: "Use last year's photo.",
};

describe("graphics request email", () => {
  it("builds the subject with a friendly needed-by date", () => {
    expect(graphicsRequestSubject("Jingle Jam", "12/1/2026")).toBe("Graphics Request: Jingle Jam (needed by Tue, Dec 1)");
    const draft = graphicsRequestDraft(filled);
    expect(draft.subject).toBe("Graphics Request: Jingle Jam (needed by Tue, Dec 1)");
    expect(draft.text).toContain("Name: Blake Nguyen");
    expect(draft.text).toContain("Email: blake@mtvernon.church");
    expect(draft.text).toContain("What it's for: A square post and a Sunday slide");
    expect(draft.text).toContain("Where it will be used: The Weekly, Sunday slides");
    expect(draft.text).toContain("Exact wording:\nCome sing at 4 PM.");
    expect(draft.text).toContain("Notes:\nUse last year's photo.");
  });

  it("requires a name, email, event, purpose, deadline, and one placement", () => {
    expect(() => graphicsRequestDraft({ ...filled, name: "  " })).toThrow(/name/);
    expect(() => graphicsRequestDraft({ ...filled, email: "not-an-email" })).toThrow(/email/);
    expect(() => graphicsRequestDraft({ ...filled, event: "" })).toThrow(/event/);
    expect(() => graphicsRequestDraft({ ...filled, purpose: "" })).toThrow(/what it's for/i);
    expect(() => graphicsRequestDraft({ ...filled, neededBy: "" })).toThrow(/need it by/);
    expect(() => graphicsRequestDraft({ ...filled, placements: [] })).toThrow(/at least one/);
    expect(() => graphicsRequestDraft({ ...filled, placements: ["TikTok"] })).toThrow(/at least one/);
    try {
      graphicsRequestDraft({ ...filled, email: "" });
    } catch (error) {
      expect(error).toBeInstanceOf(HubError);
    }
  });
});
