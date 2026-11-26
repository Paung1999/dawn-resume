import { describe, expect, it } from "vitest";
import { composeLetter, groundLetterParagraphs, templateParagraphs } from "../src/modules/coverLetters/draft";
import { blankResumeContent, normalizeResumeContent } from "../src/modules/resumeBuilder/schema";

const content = normalizeResumeContent({
  ...blankResumeContent,
  contact: { name: "Mya Thandar" },
  experience: [{
    id: "exp-1",
    title: "Senior Accountant",
    employer: "Golden Lotus Trading Co., Ltd.",
    current: true,
    bullets: ["Reconciled 40 bank accounts each month with zero errors.", "Responsible for audits.", "Reduced month-end close from 8 to 5 days."]
  }],
  skills: [{ id: "skills-1", category: "Accounting", items: ["IFRS", "Accounts Payable"] }]
});
const resumeText = "Mya Thandar\nSenior Accountant\nGolden Lotus Trading Co., Ltd.\nReconciled 40 bank accounts each month with zero errors.\nReduced month-end close from 8 to 5 days.\nIFRS, Accounts Payable, Excel";

describe("template cover letter", () => {
  it("uses only the resume's role, its verb bullets, and matched keywords", () => {
    const paragraphs = templateParagraphs({ content, resumeText, jobTitle: "Senior Accountant", company: "Lotus Bank", matchedKeywords: ["ifrs", "accounts payable", "excel"] });

    expect(paragraphs).toEqual([
      "I'm writing to apply for the Senior Accountant role at Lotus Bank.",
      "In my role as Senior Accountant at Golden Lotus Trading Co., Ltd., I reconciled 40 bank accounts each month with zero errors. I also reduced month-end close from 8 to 5 days.",
      "My experience includes IFRS, Accounts Payable and Excel.",
      "Thank you for considering my application. I would welcome the chance to discuss how my experience could support Lotus Bank."
    ]);
  });

  it("skips what the resume doesn't have instead of inventing it", () => {
    const empty = normalizeResumeContent({ ...blankResumeContent, contact: { name: "" } });
    const paragraphs = templateParagraphs({ content: empty, resumeText: "", jobTitle: "Analyst", company: null, matchedKeywords: [] });

    expect(paragraphs).toEqual([
      "I'm writing to apply for the Analyst role.",
      "Thank you for considering my application. I would welcome the chance to discuss how my experience could support your team."
    ]);
  });

  it("adds the greeting and sign-off around the body", () => {
    expect(composeLetter(["First.", "Second."], "Mya Thandar")).toBe("Dear Hiring Manager,\n\nFirst.\n\nSecond.\n\nSincerely,\nMya Thandar");
  });
});

describe("grounding an AI cover letter", () => {
  it("keeps faithful sentences and removes ones with new numbers or names only the job mentions", () => {
    const result = groundLetterParagraphs([
      "Dear Hiring Manager,",
      "I'm applying for the Senior Accountant role at Lotus Bank. At Golden Lotus Trading Co., Ltd., I reconciled 40 bank accounts each month with zero errors.",
      "I reduced month-end close from 8 to 5 days. I also cut costs by 25%.",
      "I have deep experience with SQL and Power BI. My work with IFRS keeps reporting accurate.",
      "Sincerely, Mya"
    ], resumeText, ["Senior Accountant", "Lotus Bank"]);

    expect(result.paragraphs).toEqual([
      "I'm applying for the Senior Accountant role at Lotus Bank. At Golden Lotus Trading Co., Ltd., I reconciled 40 bank accounts each month with zero errors.",
      "I reduced month-end close from 8 to 5 days.",
      "My work with IFRS keeps reporting accurate."
    ]);
    expect(result.removed).toBe(2);
  });

  it("removes sentences naming an employer the resume doesn't have", () => {
    const result = groundLetterParagraphs(["At Deloitte I led audits for Fortune clients."], resumeText, ["Auditor", "Acme"]);

    expect(result.paragraphs).toEqual([]);
    expect(result.removed).toBe(1);
  });
});
