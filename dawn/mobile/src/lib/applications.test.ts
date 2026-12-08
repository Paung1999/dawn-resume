import { applicationSummary, filterApplications, followUpState, formatDateOnly, localDateString, needsFollowUp } from "./applications";
import type { JobDescription } from "./types";

function job(overrides: Partial<JobDescription>): JobDescription {
  return {
    id: "job-1",
    userId: "user-1",
    title: "Accountant",
    company: "Bright Pixel",
    sourceText: "",
    normalizedText: "",
    createdAt: "2026-11-01T10:00:00.000Z",
    updatedAt: "2026-11-01T10:00:00.000Z",
    applicationStatus: "SAVED",
    statusChangedAt: "2026-11-01T10:00:00.000Z",
    ...overrides
  };
}

describe("follow-ups", () => {
  const today = "2026-12-08";

  it("is overdue before today, due today, and upcoming after", () => {
    expect(followUpState(job({ followUpAt: "2026-12-07T00:00:00.000Z" }), today)).toBe("overdue");
    expect(followUpState(job({ followUpAt: "2026-12-08T00:00:00.000Z" }), today)).toBe("due");
    expect(followUpState(job({ followUpAt: "2026-12-09T00:00:00.000Z" }), today)).toBe("upcoming");
    expect(followUpState(job({}), today)).toBeNull();
  });

  it("never needs a follow-up once the application is closed", () => {
    expect(needsFollowUp(job({ followUpAt: "2026-12-01T00:00:00.000Z", applicationStatus: "REJECTED" }), today)).toBe(false);
    expect(needsFollowUp(job({ followUpAt: "2026-12-01T00:00:00.000Z", applicationStatus: "APPLIED" }), today)).toBe(true);
  });
});

describe("filterApplications", () => {
  it("filters by stage and puts follow-ups that need attention first", () => {
    const jobs = [
      job({ id: "recent", applicationStatus: "APPLIED", statusChangedAt: "2026-12-05T00:00:00.000Z" }),
      job({ id: "follow-up", applicationStatus: "APPLIED", statusChangedAt: "2026-11-20T00:00:00.000Z", followUpAt: "2026-12-08T00:00:00.000Z" }),
      job({ id: "saved", applicationStatus: "SAVED" }),
      job({ id: "closed", applicationStatus: "WITHDRAWN" })
    ];

    expect(filterApplications(jobs, "APPLIED", "2026-12-08").map((item) => item.id)).toEqual(["follow-up", "recent"]);
    expect(filterApplications(jobs, "closed", "2026-12-08").map((item) => item.id)).toEqual(["closed"]);
    expect(filterApplications(jobs, "followups", "2026-12-08").map((item) => item.id)).toEqual(["follow-up"]);
    expect(filterApplications(jobs, "all", "2026-12-08")).toHaveLength(4);
  });
});

describe("applicationSummary", () => {
  it("describes the applied date, time in stage, and the resume sent", () => {
    const now = new Date("2026-12-08T12:00:00.000Z").getTime();
    expect(applicationSummary(job({
      applicationStatus: "INTERVIEW",
      appliedAt: "2026-11-20T00:00:00.000Z",
      statusChangedAt: "2026-12-05T12:00:00.000Z",
      sentResume: { id: "resume-1", name: "Finance resume", sourceType: "BUILDER" },
      sentResumeVersion: { versionNumber: 3 }
    }), now)).toBe("Applied Nov 20, 2026 · Interview for 3 days · Sent Finance resume (v3)");
    expect(applicationSummary(job({}), now)).toBe("Not applied yet");
  });
});

describe("dates", () => {
  it("keeps date-only values on their calendar day", () => {
    expect(formatDateOnly("2026-12-31T00:00:00.000Z")).toBe("Dec 31, 2026");
    expect(localDateString(new Date(2026, 0, 5))).toBe("2026-01-05");
  });
});
