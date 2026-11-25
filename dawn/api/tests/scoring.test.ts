import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { extractJobKeywords, runDeterministicScoring, SCORING_VERSION } from "../src/services/analysis/scoring";

const sampleResume = readFileSync(join(__dirname, "fixtures", "sample-resume.txt"), "utf8");

const terms = (jobText: string) => extractJobKeywords(jobText).map((keyword) => keyword.term);

describe("job keyword extraction (scoring v2)", () => {
  it("keeps multi-word skills together instead of splitting them", () => {
    const keywords = terms("Experience with machine learning and project management.");

    expect(keywords).toEqual(expect.arrayContaining(["machine learning", "project management"]));
    expect(keywords).not.toContain("machine");
    expect(keywords).not.toContain("management");
  });

  it("drops common words and job-posting filler", () => {
    const keywords = terms("We are looking for a strong candidate with excellent skills and the ability to use SQL.");

    expect(keywords).toContain("sql");
    for (const filler of ["strong", "candidate", "excellent", "skills", "ability", "looking"]) {
      expect(keywords).not.toContain(filler);
    }
  });

  it("marks required, general, and preferred terms from headings and wording", () => {
    const keywords = extractJobKeywords([
      "Responsibilities",
      "- Build dashboards",
      "Requirements:",
      "- SQL",
      "- Python",
      "Nice to have:",
      "- Tableau",
      "Kubernetes experience is a plus."
    ].join("\n"));
    const importanceOf = (term: string) => keywords.find((keyword) => keyword.term === term)?.importance;

    expect(importanceOf("dashboards")).toBe("general");
    expect(importanceOf("sql")).toBe("required");
    expect(importanceOf("python")).toBe("required");
    expect(importanceOf("tableau")).toBe("preferred");
    expect(importanceOf("kubernetes")).toBe("preferred");
    expect(keywords[0].importance).toBe("required");
  });

  it("ignores benefits and company background text", () => {
    const keywords = terms([
      "About Acme:",
      "Acme sells gardening supplies worldwide.",
      "Requirements:",
      "- Excel and reconciliation",
      "Benefits:",
      "- Health insurance and gym membership"
    ].join("\n"));

    expect(keywords).toEqual(expect.arrayContaining(["excel", "reconciliation"]));
    for (const ignored of ["gardening", "health", "insurance", "gym"]) {
      expect(keywords).not.toContain(ignored);
    }
  });

  it("does not count duty verbs or the word qualification as keywords", () => {
    const keywords = terms("Responsibilities\n- Lead month-end close\n- Prepare financial reporting\n- Manage payroll\nRequirements\n- CPA or ACCA qualification");

    expect(keywords).toEqual(expect.arrayContaining(["month end close", "financial reporting", "payroll", "cpa", "acca"]));
    for (const verb of ["lead", "prepare", "manage", "qualification"]) {
      expect(keywords).not.toContain(verb);
    }
  });

  it("finds a requirement written after a colon on the heading line", () => {
    expect(terms("Qualifications: 3+ years of SQL")).toContain("sql");
  });
});

describe("resume-to-job matching (scoring v2)", () => {
  it("treats synonyms and abbreviations as the same term", () => {
    const result = runDeterministicScoring(
      "Skills: JS, Node, Postgres, ML, A/P",
      "Requirements: JavaScript, Node.js, PostgreSQL, machine learning, accounts payable"
    );

    expect(result.matchedKeywords).toEqual(expect.arrayContaining([
      "javascript", "node.js", "postgresql", "machine learning", "accounts payable"
    ]));
    expect(result.missingKeywords).toEqual([]);
  });

  it("matches singular and plural forms", () => {
    const result = runDeterministicScoring("Built a dashboard and wrote a report.", "Create dashboards and reports.");

    expect(result.matchedKeywords).toEqual(expect.arrayContaining(["dashboards", "reports"]));
  });

  it("weights a missing required term more heavily than a missing preferred term", () => {
    const job = "Requirements:\n- SQL\n- Python\nNice to have:\n- Tableau";
    const missingPreferred = runDeterministicScoring("Skills: SQL, Python", job);
    const missingRequired = runDeterministicScoring("Skills: SQL, Tableau", job);

    expect(missingPreferred.breakdown.keywordAlignment).toBeGreaterThan(missingRequired.breakdown.keywordAlignment);
    expect(missingRequired.requiredMissingKeywords).toEqual(["python"]);
    expect(missingPreferred.requiredMissingKeywords).toEqual([]);
  });

  it("lists missing required keywords before missing preferred ones", () => {
    const result = runDeterministicScoring("Skills: Excel", "Nice to have:\n- Tableau\nRequirements:\n- SQL");

    expect(result.missingKeywords).toEqual(["sql", "tableau"]);
  });

  it("gives more skills credit when a skill is shown in experience, not only listed", () => {
    const job = "Requirements:\n- SQL";
    const shown = runDeterministicScoring("EXPERIENCE\nAnalyst\nAutomated reporting with SQL for 12 teams.\nSKILLS\nExcel", job);
    const listed = runDeterministicScoring("EXPERIENCE\nAnalyst\nAutomated reporting for 12 teams.\nSKILLS\nSQL", job);

    expect(shown.breakdown.skillsEvidence).toBe(100);
    expect(listed.breakdown.skillsEvidence).toBe(60);
  });
});

describe("achievements clarity (scoring v2)", () => {
  it("rewards action verbs with measurable results", () => {
    const result = runDeterministicScoring(
      "EXPERIENCE\nSenior Accountant — Acme Ltd\nReconciled 40 bank accounts each month with zero errors.\nReduced month-end close time by 3 days.",
      "Requirements: reconciliation"
    );

    expect(result.breakdown.achievementsClarity).toBe(100);
    expect(result.achievementSignals).toEqual({ statements: 2, withMetrics: 2, withActionVerbs: 2, weakOpenings: 0 });
  });

  it("scores duty-style bullets lower than results", () => {
    const result = runDeterministicScoring(
      "EXPERIENCE\nAccountant\nResponsible for bank reconciliations and vendor payments.",
      "Requirements: reconciliation"
    );

    expect(result.breakdown.achievementsClarity).toBe(0);
    expect(result.achievementSignals.weakOpenings).toBe(1);
  });

  it("does not count years as measurable results", () => {
    const result = runDeterministicScoring(
      "EXPERIENCE\nPrepared monthly payroll for the company from 2019 to 2021.",
      "Requirements: payroll"
    );

    expect(result.achievementSignals.withMetrics).toBe(0);
    expect(result.breakdown.achievementsClarity).toBe(50);
  });
});

describe("overall score (scoring v2)", () => {
  it("reports the scoring version", () => {
    expect(SCORING_VERSION).toBe("v2");
    expect(runDeterministicScoring("", "").scoringVersion).toBe("v2");
  });

  it("gives no free points to an empty resume", () => {
    const result = runDeterministicScoring("", "Requirements: SQL, Python, Excel");

    expect(result.overallScore).toBeLessThanOrEqual(5);
    expect(result.breakdown.keywordAlignment).toBe(0);
    expect(result.breakdown.achievementsClarity).toBe(0);
  });

  it("does not treat a date range as a phone number", () => {
    const result = runDeterministicScoring("Jane Doe\nEXPERIENCE\nAnalyst 2019 - 2021", "Requirements: SQL");

    expect(result.sectionChecks.contact).toBe(false);
  });

  it("scores the sample resume well against a matching job, with independent sub-scores", () => {
    const result = runDeterministicScoring(sampleResume, [
      "Senior Product Engineer",
      "Requirements:",
      "- TypeScript and React",
      "- Node.js and PostgreSQL",
      "- Testing",
      "Nice to have:",
      "- Kubernetes"
    ].join("\n"));

    expect(result.sectionChecks).toEqual({ contact: true, summary: true, experience: true, education: true, skills: true });
    expect(result.matchedKeywords).toEqual(expect.arrayContaining(["typescript", "react", "node.js", "postgresql", "testing"]));
    expect(result.missingKeywords).toEqual(["kubernetes"]);
    expect(result.breakdown.achievementsClarity).toBe(100);
    expect(new Set(Object.values(result.breakdown)).size).toBeGreaterThan(1);
    expect(result.overallScore).toBeGreaterThanOrEqual(70);
  });
});
