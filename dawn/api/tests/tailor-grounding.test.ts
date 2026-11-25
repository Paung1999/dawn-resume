import { describe, expect, it } from "vitest";
import { groundBulletRewrite } from "../src/modules/tailor/grounding";
import { groundBulletSuggestions, missingKeywordsFor } from "../src/modules/tailor/suggestions";
import { blankResumeContent, normalizeResumeContent } from "../src/modules/resumeBuilder/schema";

const original = "Reconciled 40 vendor accounts each month in Excel.";

describe("grounding AI bullet rewordings", () => {
  it("keeps a rewording that only uses the job's term", () => {
    expect(groundBulletRewrite(original, "Reconciled 40 accounts payable vendor accounts each month in Excel.", "accounts payable"))
      .toBe("Reconciled 40 accounts payable vendor accounts each month in Excel.");
  });

  it("rejects a rewording that adds a number, percent, or amount", () => {
    expect(groundBulletRewrite(original, "Reconciled 45 vendor accounts payable each month in Excel.", "accounts payable")).toBeNull();
    expect(groundBulletRewrite(original, "Reconciled 40 accounts payable records, cutting errors by half%.", "accounts payable")).toBeNull();
    expect(groundBulletRewrite(original, "Reconciled 40 accounts payable vendor accounts worth $2M in Excel.", "accounts payable")).toBeNull();
  });

  it("rejects a rewording that names a new tool or employer", () => {
    expect(groundBulletRewrite(original, "Reconciled 40 accounts payable vendor accounts each month in SAP.", "accounts payable")).toBeNull();
  });

  it("allows capitalized words that come from the keyword", () => {
    expect(groundBulletRewrite(original, "Reconciled 40 vendor accounts each month in Excel under IFRS.", "ifrs")).not.toBeNull();
  });

  it("rejects text without the keyword, unchanged text, and empty text", () => {
    expect(groundBulletRewrite(original, "Reconciled forty vendor accounts monthly in Excel.", "accounts payable")).toBeNull();
    expect(groundBulletRewrite(original, "reconciled 40 vendor accounts, each month, in Excel", "excel")).toBeNull();
    expect(groundBulletRewrite(original, "   ", "excel")).toBeNull();
    expect(groundBulletRewrite(original, null, "excel")).toBeNull();
  });
});

describe("choosing keywords and suggestions to offer", () => {
  const content = normalizeResumeContent({
    ...blankResumeContent,
    contact: { name: "Mya" },
    skills: [{ id: "skills-1", category: "Software", items: ["Excel"] }],
    experience: [{ id: "exp-1", title: "Accountant", bullets: [original] }]
  });

  it("lists required gaps first and leaves out matched terms and listed skills", () => {
    const keywords = missingKeywordsFor({
      aiMetadataJson: {
        keywordImportance: [
          { term: "excel", importance: "required", matched: false },
          { term: "tableau", importance: "preferred", matched: false },
          { term: "sql", importance: "required", matched: false },
          { term: "payroll", importance: "general", matched: true }
        ]
      },
      matchedKeywordsJson: ["payroll"],
      missingKeywordsJson: ["tableau", "budgeting"]
    }, content);

    expect(keywords).toEqual([
      { term: "sql", importance: "required" },
      { term: "budgeting", importance: "general" },
      { term: "tableau", importance: "preferred" }
    ]);
  });

  it("only keeps suggestions for a real bullet and a requested keyword", () => {
    const bullets = [{ ref: "exp-1:0", experienceId: "exp-1", bulletIndex: 0, text: original }];
    const suggestions = groundBulletSuggestions({
      suggestions: [
        { keyword: "accounts payable", ref: "exp-1:0", text: "Reconciled 40 accounts payable vendor accounts each month in Excel." },
        { keyword: "accounts payable", ref: "exp-9:0", text: "Something else with accounts payable." },
        { keyword: "sql", ref: "exp-1:0", text: "Reconciled 40 vendor accounts each month in Excel and sql." },
        { keyword: "accounts payable", ref: "exp-1:0", text: "Duplicate accounts payable for the same bullet, 40 Excel." }
      ]
    }, ["accounts payable"], bullets);

    expect(suggestions).toEqual([{
      keyword: "accounts payable",
      experienceId: "exp-1",
      bulletIndex: 0,
      original,
      text: "Reconciled 40 accounts payable vendor accounts each month in Excel."
    }]);
  });
});
