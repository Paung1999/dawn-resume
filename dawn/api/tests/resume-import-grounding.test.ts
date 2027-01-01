import { describe, expect, it } from "vitest";
import { aiResumeImportSchema } from "../src/services/ai/types";
import { groundImportDraft, mergeImportDrafts } from "../src/modules/resumeImport/grounding";
import { parseResumeForBuilder } from "../src/modules/resumeImport/parser";

const resumeText = `Mya Thandar
mya.thandar@example.com | linkedin.com/in/mya-thandar

EXPERIENCE
Senior Accountant, Golden Lotus Trading Co., Ltd., Jan 2021 – Present
Reconciled 40 bank accounts each month
with zero errors.

LANGUAGES
Burmese, English`;

const ai = (value: unknown) => aiResumeImportSchema.parse(value);

describe("resume import grounding", () => {
  it("keeps values the AI copied from the resume, ignoring spacing and line breaks", () => {
    const grounded = groundImportDraft(ai({
      experience: [{
        title: "Senior Accountant",
        employer: "Golden Lotus Trading Co., Ltd.",
        startDate: "Jan 2021",
        current: true,
        bullets: ["Reconciled 40 bank accounts each month with zero errors."]
      }]
    }), resumeText);

    expect(grounded.droppedValues).toBe(0);
    expect(grounded.sections.experience).toEqual([{
      id: "exp-1",
      title: "Senior Accountant",
      employer: "Golden Lotus Trading Co., Ltd.",
      location: undefined,
      startDate: "Jan 2021",
      endDate: undefined,
      current: true,
      bullets: ["Reconciled 40 bank accounts each month with zero errors."]
    }]);
  });

  it("drops reworded or invented values and entries left with nothing", () => {
    const grounded = groundImportDraft(ai({
      contact: { name: "Mya Thandar", headline: "Award-winning finance leader" },
      experience: [
        { title: "Senior Accountant", employer: "Golden Lotus Trading", bullets: ["Reconciled 40+ accounts monthly, saving $2M."] },
        { title: "Chief Financial Officer", employer: "Invented Corp" }
      ]
    }), resumeText);

    expect(grounded.sections.contact.headline).toBeUndefined();
    expect(grounded.sections.experience).toHaveLength(1);
    expect(grounded.sections.experience[0].employer).toBe("Golden Lotus Trading");
    expect(grounded.sections.experience[0].bullets).toEqual([]);
    expect(grounded.droppedValues).toBe(4);
  });

  it("only marks a job current when the resume says so", () => {
    const grounded = groundImportDraft(ai({
      experience: [{ title: "Senior Accountant", current: true }]
    }), "EXPERIENCE\nSenior Accountant, 2019 - 2021");

    expect(grounded.sections.experience[0].current).toBeUndefined();
  });

  it("does not accept a language level that is not in the resume", () => {
    const grounded = groundImportDraft(ai({
      languages: [{ language: "Burmese", proficiency: "Native" }, { language: "English", proficiency: "Fluent" }]
    }), resumeText);

    expect(grounded.sections.languages.map((entry) => entry.proficiency)).toEqual(["basic", "basic"]);
  });

  it("keeps links written without https://", () => {
    const grounded = groundImportDraft(ai({
      contact: { links: [{ label: "LinkedIn", url: "https://www.linkedin.com/in/mya-thandar" }, { label: "Blog", url: "https://made-up.example" }] }
    }), resumeText);

    expect(grounded.sections.contact.links).toEqual([{ label: "LinkedIn", url: "https://www.linkedin.com/in/mya-thandar" }]);
  });

  it("keeps a project's technologies and link only when the resume has them", () => {
    const projectText = "PROJECTS\nShop App | React, Node.js, PostgreSQL\nBuilt a shop.\nDemo: github.com/mya/shop";
    const grounded = groundImportDraft(ai({
      projects: [{ name: "Shop App", technologies: ["React", "Node.js", "Kubernetes"], url: "github.com/mya/shop", bullets: ["Built a shop."] }]
    }), projectText);

    expect(grounded.sections.projects[0]).toMatchObject({
      name: "Shop App",
      technologies: ["React", "Node.js"],
      url: "https://github.com/mya/shop",
      bullets: ["Built a shop."]
    });
    expect(grounded.droppedValues).toBe(1);
  });
});

describe("merging AI and rule-based imports", () => {
  it("uses the AI's sections when it found them and the rules otherwise", () => {
    const rules = parseResumeForBuilder(resumeText);
    const grounded = groundImportDraft(ai({
      contact: { name: "Mya Thandar" },
      experience: [{ title: "Senior Accountant", employer: "Golden Lotus Trading Co., Ltd.", bullets: [] }]
    }), resumeText);

    const merged = mergeImportDrafts(rules, grounded);

    expect(merged.aiSections).toEqual(["contact", "experience"]);
    expect(merged.content.experience[0].employer).toBe("Golden Lotus Trading Co., Ltd.");
    // Contact fields the AI did not return come from the rules.
    expect(merged.content.contact.email).toBe("mya.thandar@example.com");
    // Languages were not returned by the AI, so the rule-based ones are kept.
    expect(merged.content.languages.map((entry) => entry.language)).toEqual(["Burmese", "English"]);
  });

  it("falls back to the rules entirely when the AI returns nothing usable", () => {
    const rules = parseResumeForBuilder(resumeText);
    const merged = mergeImportDrafts(rules, groundImportDraft(ai({ experience: [{ title: "Invented role" }] }), resumeText));

    expect(merged.aiSections).toEqual([]);
    expect(merged.content).toEqual(rules.content);
    expect(merged.warnings).toContain("dawn left out details the AI suggested that are not written in your file.");
  });

  describe("when the AI skips entries the rules found", () => {
    const threeJobs = `Jane Doe

EXPERIENCE
Senior Accountant   Jan 2023 – Apr 2026
Acme Co., Ltd | Yangon, Myanmar
• Managed month-end closing and account reconciliations.
Accountant   Jun 2021 – Dec 2022
Acme Co., Ltd | Yangon, Myanmar
• Recorded sales and purchases in QuickBooks every day.
Professional Accountant (Job Training)   Jan 2026
Example Training Pte Ltd | Singapore
• Prepared full set of accounts for practice companies.

EDUCATION
Diploma in Accounting
Example College
Diploma in Teaching
Example College`;
    const senior = { title: "Senior Accountant", employer: "Acme Co., Ltd", startDate: "Jan 2023", endDate: "Apr 2026", bullets: ["Managed month-end closing and account reconciliations."] };
    const accountant = { title: "Accountant", employer: "Acme Co., Ltd", startDate: "Jun 2021", endDate: "Dec 2022", bullets: ["Recorded sales and purchases in QuickBooks every day."] };
    const training = { title: "Professional Accountant (Job Training)", employer: "Example Training Pte Ltd", endDate: "Jan 2026", bullets: ["Prepared full set of accounts for practice companies."] };
    const merge = (value: unknown) => mergeImportDrafts(parseResumeForBuilder(threeJobs), groundImportDraft(ai(value), threeJobs)).content;
    const jobs = (value: unknown) => merge(value).experience.map((entry) => [entry.id, entry.title, entry.bullets?.length]);
    const allJobs = [["exp-1", senior.title, 1], ["exp-2", accountant.title, 1], ["exp-3", training.title, 1]];

    it("adds back the jobs after the first one", () => {
      expect(jobs({ experience: [senior] })).toEqual(allJobs);
    });

    it("puts skipped jobs back in resume order", () => {
      expect(jobs({ experience: [accountant] })).toEqual(allJobs);
      expect(jobs({ experience: [senior, training] })).toEqual(allJobs);
    });

    it("does not repeat a job whose bullets were reworded, or one placed in another section", () => {
      expect(jobs({ experience: [{ ...senior, bullets: ["Ran closing."] }, accountant] })).toEqual([["exp-1", senior.title, 0], ...allJobs.slice(1)]);
      expect(jobs({ experience: [senior, accountant], projects: [{ name: training.title, bullets: training.bullets }] })).toEqual(allJobs.slice(0, 2));
    });

    it("adds back a second qualification from the same school", () => {
      expect(merge({ education: [{ degree: "Diploma in Accounting", institution: "Example College" }] }).education.map((entry) => entry.fieldOfStudy ?? entry.degree))
        .toEqual(["Diploma in Accounting", "Teaching"]);
    });
  });

  it("accepts nulls and extra keys from the provider", () => {
    expect(() => ai({ contact: { name: null, extra: "x" }, summary: null, experience: [{ title: "A", bullets: null }], unknown: 1 })).not.toThrow();
  });
});
