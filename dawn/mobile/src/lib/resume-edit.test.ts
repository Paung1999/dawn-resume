import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  cleanExperience, cleanSkills, headingErrors, linkError, parseSkillText, pdfFileName, sectionSummary, skillDrafts, TEMPLATES, webOnlySections
} from "./resume-edit";
import type { BuilderContent } from "./types";

const content: BuilderContent = {
  contact: { name: "Mya Su", headline: "Accountant" },
  summary: "",
  education: [],
  experience: [{ id: "experience-1", title: "Accountant", employer: "Bright Pixel", bullets: ["Closed the books."] }],
  skills: [{ id: "skills-1", category: "Tools", items: ["Excel", "", "SAP"] }],
  projects: [],
  certifications: [{ id: "c" }],
  awards: [],
  languages: [],
  customSections: []
};

describe("heading", () => {
  it("blocks only what the API would refuse", () => {
    expect(headingErrors({ name: "" })).toEqual([]);
    expect(headingErrors({ name: "Mya", email: "mya@", phone: "12" })).toEqual(["Enter a valid email address.", "Enter a valid phone number."]);
  });

  it("needs a complete http or https link", () => {
    expect(linkError({ label: "LinkedIn", url: "https://linkedin.com/in/mya" })).toBeUndefined();
    expect(linkError({ label: "LinkedIn", url: "linkedin.com/in/mya" })).toMatch("https://");
    expect(linkError({ label: "Site", url: "javascript:alert(1)" })).toBeDefined();
    expect(linkError({ label: "", url: "https://example.com" })).toMatch("label");
  });
});

describe("entries and skills", () => {
  it("drops entries and bullets that were never filled in", () => {
    expect(cleanExperience([
      { id: "a", title: "Accountant", bullets: ["Did a thing", " ", ""] },
      { id: "b", current: true, bullets: [""] }
    ])).toEqual([{ id: "a", title: "Accountant", bullets: ["Did a thing"] }]);
  });

  it("reads comma-separated skills once each, keeping their order", () => {
    expect(parseSkillText("Excel, SAP,\nexcel , , IFRS")).toEqual(["Excel", "SAP", "IFRS"]);
    expect(cleanSkills([...skillDrafts(content.skills), { id: "empty", category: " ", text: "" }]))
      .toEqual([{ id: "skills-1", category: "Tools", items: ["Excel", "SAP"] }]);
  });
});

describe("section list", () => {
  it("describes each section", () => {
    expect(sectionSummary("heading", content)).toBe("Mya Su · Accountant");
    expect(sectionSummary("experience", content)).toBe("1 role · Accountant, Bright Pixel");
    expect(sectionSummary("skills", content)).toBe("2 skills");
    expect(sectionSummary("education", content)).toBe("Not started");
    expect(webOnlySections(content)).toEqual(["certifications"]);
  });
});

describe("templates", () => {
  it("has the same names and photo support as the web registry", () => {
    const source = readFileSync(join(__dirname, "../../../web/src/lib/template-registry.ts"), "utf8");
    const registry = source.slice(source.indexOf("export const templateRegistry"), source.indexOf("satisfies TemplateDefinition[]"));
    const found: typeof TEMPLATES = {};
    for (const block of registry.split(/\n {2}(?=\{|legacy\()/).slice(1)) {
      const [, key, name] = /key: "([^"]+)", name: "([^"]+)"/.exec(block) ?? /legacy\("([^"]+)", "([^"]+)"/.exec(block)!;
      found[key] = { name, ...(block.includes("supportsPhoto: true") ? { supportsPhoto: true } : {}) };
    }
    expect(found).toEqual(TEMPLATES);
  });
});

describe("pdfFileName", () => {
  it("removes characters that file systems reject and keeps other scripts", () => {
    expect(pdfFileName("Mya: Finance/Audit?")).toBe("Mya Finance Audit.pdf");
    expect(pdfFileName("ကိုယ်ရေး")).toBe("ကိုယ်ရေး.pdf");
    expect(pdfFileName("../..")).toBe("Resume.pdf");
  });
});
