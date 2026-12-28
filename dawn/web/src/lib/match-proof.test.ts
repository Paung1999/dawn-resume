import { describe, expect, it } from "vitest";
import { firstGap, proofHeadline } from "@/lib/match-proof";
import type { MatchProof, ProofRequirement } from "@/lib/types";

const line = (text: string, status: ProofRequirement["status"], ...missing: string[]): ProofRequirement => ({
  text, status, importance: "required", terms: missing.map((term) => ({ term, isSkill: true, places: [] }))
});
const headline = (requirements: ProofRequirement[], matched: string[] = []) => {
  const proof: MatchProof = { version: 1, requirements, places: [] };
  return proofHeadline(proof, firstGap(proof, matched));
};
const found = (count: number) => Array.from({ length: count }, (_, index) => line(`Skill ${index}`, "found"));

describe("proofHeadline", () => {
  it.each([
    [found(1), "The one requirement is proven."],
    [found(3), "All three requirements are proven."],
    [[...found(4), line("GraphQL", "missing", "graphql")], "Four of five requirements are proven. GraphQL is the gap."],
    [[...found(1), line("Docker", "missing", "docker"), line("Go", "missing", "go")], "One of three requirements is proven. Docker is the first gap."],
    [[line("Docker", "missing", "docker")], "The one requirement isn't proven yet. Docker is the gap."],
    [[...found(1), line("Docker, Git or Terraform", "missing", "docker", "git", "terraform")], "One of two requirements is proven."],
    [[...found(1), line("Good with people", "unclear"), line("Curious", "unclear")], "dawn could judge 1 of 3 lines in this job post"]
  ])("sums up %#", (requirements, expected) => {
    expect(headline(requirements)).toBe(expected);
  });

  it("doesn't name a gap the AI review recognized", () => {
    expect(headline([...found(1), line("GraphQL", "missing", "graphql")], ["GraphQL"])).toBe("One of two requirements is proven.");
  });
});
