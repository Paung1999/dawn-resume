import { describe, expect, it } from "vitest";
import { gradeForScore, runResumeCheckerScoring } from "../src/services/resumeChecker/scoring";

const resumeText = [
  "Dawn Demo",
  "Full-stack engineer",
  "demo@example.com | +95 555 123456 | linkedin.com/in/dawn-demo",
  "",
  "Professional Summary",
  "Full-stack engineer building measurable product outcomes.",
  "",
  "Work Experience",
  "Senior Engineer — Bright Pixel",
  "Built a TypeScript and React platform that reduced release time by 30%.",
  "Led collaboration with product and design teams.",
  "",
  "Education",
  "BSc Computer Science — Dawn University",
  "",
  "Skills",
  "React, TypeScript, PostgreSQL, AWS"
].join("\n");

describe("standalone resume checker scoring", () => {
  it("returns the four explainable analysis sections", () => {
    const result = runResumeCheckerScoring(resumeText, {
      sourceType: "IMPORTED",
      format: "PDF",
      sizeBytes: 359000,
      pageCount: 2
    });

    expect(result.documentSynopsis.metrics.wordCount).toBeGreaterThan(20);
    expect(result.dataIdentification.metrics.emailDetected).toBe(true);
    expect(result.dataIdentification.metrics.phoneDetected).toBe(true);
    expect(result.lexicalAnalysis.metrics.quantifiedDataCount).toBeGreaterThan(0);
    expect(result.semanticAnalysis.metrics.achievementCount).toBeGreaterThan(0);
    expect(result.documentSynopsis.checks.length).toBeGreaterThan(0);
    expect(result.recommendations).toEqual(expect.any(Array));
  });

  it("maps score ranges to stable report grades", () => {
    expect(gradeForScore(98)).toBe("A+");
    expect(gradeForScore(90)).toBe("A");
    expect(gradeForScore(80)).toBe("B");
    expect(gradeForScore(70)).toBe("C");
    expect(gradeForScore(60)).toBe("D");
    expect(gradeForScore(59)).toBe("F");
  });
});
