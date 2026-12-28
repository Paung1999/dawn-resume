import { describe, expect, it } from "vitest";
import { nextSteps } from "@/lib/do-next";
import type { Analysis, JobDescription } from "@/lib/types";

const TODAY = "2026-12-27";
const job = (fields: Partial<JobDescription>) => ({ id: "job", title: "Engineer", company: "Acme", applicationStatus: "SAVED", ...fields }) as JobDescription;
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
    expect(nextSteps([at("good", 80), at("best", 84), at("sent", 95, "APPLIED")], [], TODAY).map((step) => step.title)).toEqual(["Apply to best"]);
  });

  it("names a missing required skill, but not an everyday word, one the AI found or one from a closed application", () => {
    expect(nextSteps([], [check({})], TODAY)[0]).toMatchObject({ title: "“GraphQL” is missing from your resume", to: "/app/analyses/check" });
    expect(nextSteps([], [check({ matchedKeywordsJson: ["graphql"] })], TODAY)).toEqual([]);
    expect(nextSteps([job({ applicationStatus: "REJECTED" })], [check({})], TODAY)).toEqual([]);
  });
});
