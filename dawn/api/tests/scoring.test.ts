import { describe, expect, it } from "vitest";
import { plainTextFromContent, runDeterministicScoring, tokenize } from "../src/services/analysis/scoring";

describe("deterministic ATS scoring", () => {
  it("extracts normalized terms and removes common stop words", () => {
    expect(tokenize("React and TypeScript with PostgreSQL")).toEqual(
      expect.arrayContaining(["react", "typescript", "postgresql"])
    );
    expect(tokenize("React and TypeScript")).not.toContain("and");
  });

  it("calculates matched and missing job keywords", () => {
    const result = runDeterministicScoring(
      "Summary Experience Skills: React TypeScript",
      "Senior engineer with React TypeScript PostgreSQL"
    );

    expect(result.matchedKeywords).toEqual(expect.arrayContaining(["react", "typescript"]));
    expect(result.missingKeywords).toContain("postgresql");
    expect(result.overallScore).toBeGreaterThan(0);
  });

  it("flattens structured resume content", () => {
    expect(plainTextFromContent({
      summary: "Engineer",
      skills: ["React", "Node.js"]
    })).toContain("summary Engineer skills React Node.js");
  });
});

