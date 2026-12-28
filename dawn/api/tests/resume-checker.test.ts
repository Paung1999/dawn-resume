import { describe, expect, it } from "vitest";
import { linesWithoutResult } from "../src/services/resumeChecker/results";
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

  it.each([
    ["github.com/priya and gitlab.com/priya", "git"],
    ["JavaScript and PostgreSQL", "java"],
    ["JavaScript and PostgreSQL", "sql"],
    ["Excellent interest in restaurants", "excel"],
    ["Excellent interest in restaurants", "rest"]
  ])("doesn't read a skill inside another word: “%s” is not %s", (text, term) => {
    expect(runResumeCheckerScoring(text, { sourceType: "BUILDER" }).semanticAnalysis.metrics.hardSkillEvidence).not.toContain(term);
  });

  it("still reads skills next to punctuation", () => {
    const { metrics } = runResumeCheckerScoring("Git/GitHub, Node.js, (SQL), Power BI.", { sourceType: "BUILDER" }).semanticAnalysis;
    expect(metrics.hardSkillEvidence).toEqual(expect.arrayContaining(["git", "node.js", "sql", "power bi"]));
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

describe("lines without a result", () => {
  const read = (...lines: string[]) => {
    const text = ["EXPERIENCE", ...lines, "SKILLS", "A long list of many skills here"].join("\n");
    return linesWithoutResult(text).map(({ start, end }) => text.slice(start, end));
  };

  it("finds lines that only say what was done", () => {
    expect(read("• Built the query planner behind the analytics API", "• Reduced load time from 3.2 s to 900 ms for customers"))
      .toEqual(["Built the query planner behind the analytics API"]);
  });

  it.each([
    "• Mentor four engineers and run the weekly design review",
    "• Moved settlement jobs, cutting reconciliation from hours to minutes",
    "Senior Software Engineer, Brightwave Payments Ltd",
    "Technologies: React, Express, Prisma, and several others too",
    "Demo and code live at https://example.com for everyone",
    "• Fixed bugs",
    "Junior software developer Jan 2022 – May 2023",
    "Junior software developer\nxyz tech and sons"
  ])("leaves out “%s”", (line) => {
    expect(read(line)).toEqual([]);
  });

  it("doesn't count a year or a name with a digit as a result", () => {
    expect(read("• Rebuilt the marketing site in HTML5 during 2022")).toHaveLength(1);
  });

  it("judges a sentence wrapped over two lines as a whole", () => {
    expect(read("• Built the checkout for the shop and cut the", "time to pay by 40% for every customer")).toEqual([]);
    expect(read("• Built the checkout for the shop and the", "emails that customers get after paying")).toHaveLength(2);
  });
});
