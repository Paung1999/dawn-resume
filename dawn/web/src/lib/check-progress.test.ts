import { describe, expect, it } from "vitest";
import { compareChecks } from "@/lib/check-progress";

const breakdown = { keywordAlignment: 51, skillsEvidence: 43, achievementsClarity: 100, structureReadability: 86, jobCoverage: 67 };
const first = { overallScore: 64, scoreBreakdownJson: breakdown, matchedKeywordsJson: ["ifrs", "Excel"], missingKeywordsJson: ["sql", "power bi", "cpa"] };
const second = {
  overallScore: 70,
  scoreBreakdownJson: { ...breakdown, keywordAlignment: 62, skillsEvidence: 52 },
  matchedKeywordsJson: ["ifrs", "excel", "sql", "power bi"],
  missingKeywordsJson: ["cpa"]
};

describe("comparing checks for the same job", () => {
  it("reports the score change, the sub-scores that moved, and newly matched keywords", () => {
    expect(compareChecks(second, first)).toEqual({
      scoreChange: 6,
      breakdownChanges: [{ label: "Keyword alignment", change: 11 }, { label: "Skills evidence", change: 9 }],
      newlyMatched: ["sql", "power bi"],
      stillMissing: 1
    });
  });

  it("ignores letter case when finding newly matched keywords", () => {
    expect(compareChecks(second, first).newlyMatched).not.toContain("excel");
  });

  it("only reports what's still missing when there's no earlier check", () => {
    expect(compareChecks(first)).toEqual({ scoreChange: null, breakdownChanges: [], newlyMatched: [], stillMissing: 3 });
  });
});
