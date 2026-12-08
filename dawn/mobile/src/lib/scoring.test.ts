import { orderMissingKeywords, scoreLabel, scoringSourceOf, snapshotStats, topFindings } from "./scoring";
import type { ResumeCheck, ResumeCheckFinding } from "./types";

describe("ATS check reading", () => {
  it("labels scores like the web report", () => {
    expect(scoreLabel(85)).toBe("Strong match");
    expect(scoreLabel(60)).toBe("Promising");
    expect(scoreLabel(59)).toBe("Needs work");
    expect(scoreLabel(null)).toBe("—");
  });

  it("lists required missing keywords first and never shows a matched term as missing", () => {
    const result = orderMissingKeywords({
      matchedKeywordsJson: ["Excel"],
      missingKeywordsJson: ["IFRS", "SAP", "budgeting"],
      aiMetadataJson: {
        keywordImportance: [
          { term: "SAP", importance: "required", matched: false },
          { term: "excel", importance: "required", matched: false },
          { term: "budgeting", importance: "preferred", matched: false }
        ]
      }
    });

    expect(result).toEqual({ required: ["SAP"], other: ["IFRS", "budgeting"] });
  });

  it("treats checks saved without a source as AI-scored", () => {
    expect(scoringSourceOf(null)).toBe("provider");
    expect(scoringSourceOf({ aiSource: "deterministic-fallback" })).toBe("deterministic-fallback");
  });
});

function finding(id: string, severity: ResumeCheckFinding["severity"]): ResumeCheckFinding {
  return { id, severity, section: "Lexical Analysis", title: id, explanation: "", suggestedAction: "", evidence: [], needsReview: false };
}

describe("Resume Checker reading", () => {
  it("picks the three findings to fix first by severity, keeping the checker's order", () => {
    const findings = [finding("low-1", "low"), finding("high-1", "high"), finding("medium-1", "medium"), finding("high-2", "high")];
    expect(topFindings(findings).map((item) => item.id)).toEqual(["high-1", "high-2", "medium-1"]);
  });

  it("builds the snapshot from the metrics the report returned", () => {
    const check = {
      documentSynopsisJson: { score: 90, checks: [], metrics: { pageCount: 2, wordCount: 640 } },
      semanticAnalysisJson: {
        score: 70,
        checks: [],
        metrics: { achievementCount: 4 },
        hardSkills: [{ text: "Excel", confidence: 1 }, { text: "SAP", confidence: 1 }, { text: "Excel", confidence: 1 }]
      }
    } as unknown as ResumeCheck;

    expect(snapshotStats(check)).toEqual([
      { label: "Pages", value: 2 },
      { label: "Words", value: 640 },
      { label: "Measured outcomes", value: 4 },
      { label: "Hard skills", value: 2 }
    ]);
  });
});
