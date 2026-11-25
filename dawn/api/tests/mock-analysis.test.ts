import { describe, expect, it } from "vitest";
import { MockResumeAiProvider } from "../src/services/ai/mockProvider";
import { runDeterministicScoring } from "../src/services/analysis/scoring";

const resumeText = "EXPERIENCE\nAnalyst\nResponsible for monthly reports.\nSKILLS\nSQL";
const jobText = "Requirements:\n- SQL\n- Python\nNice to have:\n- Tableau";

describe("mock AI job analysis", () => {
  it("repeats dawn's rule-based scores instead of fixed numbers", async () => {
    const deterministic = runDeterministicScoring(resumeText, jobText);
    const result = await new MockResumeAiProvider().analyzeResume({
      resumeText,
      jobDescriptionText: jobText,
      deterministicSignals: {
        matchedKeywords: deterministic.matchedKeywords,
        missingKeywords: deterministic.missingKeywords,
        requiredMissingKeywords: deterministic.requiredMissingKeywords,
        sectionChecks: deterministic.sectionChecks,
        deterministicScore: deterministic.overallScore,
        deterministicBreakdown: deterministic.breakdown
      }
    });

    expect(result.score).toBe(deterministic.overallScore);
    expect(result.breakdown).toEqual(deterministic.breakdown);
    expect(result.recommendations.map((recommendation) => recommendation.id)).toEqual([
      "missing-required-keywords",
      "missing-keywords",
      "weak-achievements",
      "missing-summary"
    ]);
    expect(result.recommendations[0].explanation).toContain("python");
    expect(result.recommendations[0].explanation).not.toContain("tableau");
  });

  it("still works when the rule-based scores are not supplied", async () => {
    const result = await new MockResumeAiProvider().analyzeResume({
      resumeText,
      jobDescriptionText: jobText,
      deterministicSignals: {
        matchedKeywords: ["sql"],
        missingKeywords: ["python"],
        sectionChecks: { contact: false, summary: false, experience: true, education: false, skills: true }
      }
    });

    expect(result.breakdown.achievementsClarity).toBe(0);
    expect(result.score).toBeGreaterThan(0);
    expect(result.recommendations[0].id).toBe("missing-keywords");
  });
});
