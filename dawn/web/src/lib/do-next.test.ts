import { describe, expect, it } from "vitest";
import { nextSteps, usualNextStep } from "@/lib/do-next";
import type { Analysis, JobDescription } from "@/lib/types";

const TODAY = "2026-12-27";
const job = (fields: Partial<JobDescription>) => ({ id: "job", title: "Engineer", company: "Acme", applicationStatus: "SAVED", statusChangedAt: "2026-12-01T00:00:00Z", ...fields }) as JobDescription;
const check = (fields: Partial<Analysis>) => ({
  id: "check", jobDescriptionId: "job", status: "COMPLETED", jobDescription: { title: "Engineer" },
  aiMetadataJson: { keywordImportance: [
    { term: "Go", importance: "required", matched: true, isSkill: true },
    { term: "improve", importance: "required", matched: false, isSkill: false },
    { term: "Terraform", importance: "preferred", matched: false, isSkill: true },
    { term: "GraphQL", importance: "required", matched: false, isSkill: true }
  ] },
  ...fields
}) as Analysis;

describe("nextSteps", () => {
  it("suggests nothing when there is nothing to act on", () => {
    expect(nextSteps([], [], TODAY)).toEqual([]);
    expect(nextSteps([job({ followUpAt: "2026-12-28T00:00:00Z" })], [check({ status: "FAILED" })], TODAY)).toEqual([]);
  });

  it("puts the most overdue follow-up first", () => {
    const steps = nextSteps([
      job({ id: "a", company: "Today Ltd", applicationStatus: "APPLIED", followUpAt: "2026-12-27T00:00:00Z" }),
      job({ id: "b", company: "Late Ltd", applicationStatus: "INTERVIEW", followUpAt: "2026-12-20T00:00:00Z" })
    ], [], TODAY);
    expect(steps.map((step) => step.title)).toEqual(["Follow up with Late Ltd"]);
    expect(steps[0].detail).toContain("Dec 20, 2026");
  });

  it("suggests the best saved job, only when it is a strong match", () => {
    const at = (id: string, score: number, applicationStatus: JobDescription["applicationStatus"] = "SAVED") => job({ id, company: id, applicationStatus, bestCheck: { analysisId: id, score } });
    expect(nextSteps([at("weak", 79)], [], TODAY)).toEqual([]);
    expect(nextSteps([at("good", 80), at("best", 84), at("sent", 95, "APPLIED")], [], TODAY).map((step) => [step.title, step.detail])).toEqual([["Apply to best", expect.stringContaining("at 84 out of 100.")]]);
  });

  it("names a missing required skill, but not an everyday word, one the AI found or one from a closed application", () => {
    expect(nextSteps([], [check({})], TODAY)[0]).toMatchObject({ title: "“GraphQL” is missing from your resume", to: "/app/analyses/check" });
    expect(nextSteps([], [check({ matchedKeywordsJson: ["graphql"] })], TODAY)).toEqual([]);
    expect(nextSteps([job({ applicationStatus: "REJECTED" })], [check({})], TODAY)).toEqual([]);
  });
});

describe("usualNextStep", () => {
  const step = (jobs: JobDescription[], analyses: Analysis[] = [], hasResume = true) => usualNextStep(jobs, analyses, hasResume, TODAY);

  it("starts a new user with a resume, then a check", () => {
    expect(step([], [], false)).toMatchObject({ title: "Make your first resume", to: "/app/resumes/new" });
    expect(step([])).toMatchObject({ title: "Check your resume against a job", to: "/app/check" });
  });

  it("suggests checking the newest saved job that hasn't been checked", () => {
    const jobs = [
      job({ id: "old", company: "Old Ltd" }),
      job({ id: "new", company: "New Ltd", statusChangedAt: "2026-12-20T00:00:00Z" }),
      job({ id: "good", company: "Good Ltd", bestCheck: { analysisId: "a", score: 75 } })
    ];
    expect(step(jobs)).toMatchObject({ title: "Check your match for New Ltd", to: "/app/check?jobId=new" });
    // Running, or finished after the jobs were loaded.
    expect(step(jobs, [check({ jobDescriptionId: "new", status: "PROCESSING" }), check({ jobDescriptionId: "old" })])).toMatchObject({ title: "Apply to Good Ltd" });
    expect(step(jobs, [check({ jobDescriptionId: "new", status: "FAILED" })])).toMatchObject({ to: "/app/check?jobId=new" });
  });

  it("suggests applying to the best saved match, or improving it when it is weak", () => {
    const at = (id: string, score: number) => job({ id, company: id, bestCheck: { analysisId: `report-${id}`, score } });
    expect(step([at("a", 45), at("b", 66)])).toMatchObject({ title: "Apply to b", detail: expect.stringContaining("66 out of 100"), to: "/app/jobs?job=b" });
    expect(step([at("a", 45), at("b", 25)])).toMatchObject({ title: "Improve your match for a", detail: expect.stringContaining("45 out of 100"), to: "/app/analyses/report-a" });
  });

  it("doesn't name the job twice when it has no company", () => {
    expect(step([job({ title: "Accountant", company: null, bestCheck: { analysisId: "a", score: 75 } })]))
      .toMatchObject({ title: "Apply for Accountant", detail: "It is your best saved match, at 75 out of 100." });
  });

  it("puts an offer before everything else", () => {
    expect(step([job({ id: "saved" }), job({ id: "offer", company: "Lotus Bank", applicationStatus: "OFFER" })], [], false).title).toBe("Reply to the offer from Lotus Bank");
  });

  it("asks for a follow-up date, then for the next job", () => {
    const applied = job({ applicationStatus: "APPLIED" });
    expect(step([applied])).toMatchObject({ title: "Set a follow-up date for Acme", to: "/app/jobs?job=job" });
    expect(step([{ ...applied, followUpAt: "2027-01-03T00:00:00Z" }])).toMatchObject({ title: "Save your next job", detail: expect.stringContaining("Jan 3, 2027"), to: "/app/jobs?new" });
    expect(step([job({ applicationStatus: "REJECTED", followUpAt: "2027-01-03T00:00:00Z" })]).detail).toContain("are closed");
  });
});
