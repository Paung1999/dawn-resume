import { describe, expect, it } from "vitest";
import { dateOnly, followUpState, formatDateOnly, needsFollowUp, nextStepFor } from "@/lib/applications";
import type { ApplicationStatus } from "@/lib/types";

const job = (followUpAt: string | null, applicationStatus: ApplicationStatus = "APPLIED") => ({ followUpAt, applicationStatus });
const today = "2026-11-26";

describe("follow-up dates", () => {
  it("knows when a follow-up is overdue, due today, or upcoming", () => {
    expect(followUpState(job("2026-11-25T00:00:00.000Z"), today)).toBe("overdue");
    expect(followUpState(job("2026-11-26T00:00:00.000Z"), today)).toBe("due");
    expect(followUpState(job("2026-11-27T00:00:00.000Z"), today)).toBe("upcoming");
    expect(followUpState(job(null), today)).toBeNull();
  });

  it("never asks for a follow-up on a closed application", () => {
    expect(followUpState(job("2026-11-20T00:00:00.000Z", "REJECTED"), today)).toBeNull();
    expect(followUpState(job("2026-11-20T00:00:00.000Z", "WITHDRAWN"), today)).toBeNull();
    expect(needsFollowUp(job("2026-11-20T00:00:00.000Z", "REJECTED"), today)).toBe(false);
  });

  it("only counts due and overdue follow-ups as needing attention", () => {
    expect(needsFollowUp(job("2026-11-26T00:00:00.000Z"), today)).toBe(true);
    expect(needsFollowUp(job("2026-11-01T00:00:00.000Z"), today)).toBe(true);
    expect(needsFollowUp(job("2026-12-01T00:00:00.000Z"), today)).toBe(false);
  });

  it("shows a stored date as the same calendar day in any time zone", () => {
    // Stored as midnight UTC; a local-time formatter would show 25 November west of UTC.
    expect(formatDateOnly("2026-11-26T00:00:00.000Z")).toBe("Nov 26, 2026");
    expect(dateOnly("2026-11-26T00:00:00.000Z")).toBe("2026-11-26");
  });
});

describe("nextStepFor", () => {
  const step = (applicationStatus: ApplicationStatus, fields: { followUpAt?: string; score?: number } = {}) => nextStepFor({
    applicationStatus, followUpAt: fields.followUpAt, bestCheck: fields.score === undefined ? null : { analysisId: "check-1", score: fields.score }
  }, today);

  it("puts follow-ups first, and marks the ones that are due", () => {
    expect(step("SAVED", { followUpAt: "2026-11-20T00:00:00.000Z" })).toEqual({ label: "Follow up, due Nov 20, 2026", urgent: true });
    expect(step("INTERVIEW", { followUpAt: "2026-11-26T00:00:00.000Z" })).toEqual({ label: "Follow up today", urgent: true });
    expect(step("APPLIED", { followUpAt: "2026-12-01T00:00:00.000Z" })).toEqual({ label: "Follow up Dec 1, 2026", urgent: false });
  });

  it("depends on the match for a saved job, and on the stage after that", () => {
    expect(step("SAVED").label).toBe("Check your match");
    expect(step("SAVED", { score: 59 }).label).toBe("Improve your match");
    expect(step("SAVED", { score: 60 }).label).toBe("Apply");
    expect(step("APPLIED").label).toBe("Set a follow-up date");
    expect(step("OFFER").label).toBe("Reply to the offer");
    expect(step("REJECTED", { followUpAt: "2026-11-20T00:00:00.000Z" })).toEqual({ label: "Closed", urgent: false });
  });
});
