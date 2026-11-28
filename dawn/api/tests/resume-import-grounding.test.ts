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

  it("accepts nulls and extra keys from the provider", () => {
    expect(() => ai({ contact: { name: null, extra: "x" }, summary: null, experience: [{ title: "A", bullets: null }], unknown: 1 })).not.toThrow();
  });
});
