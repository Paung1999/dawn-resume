import { describe, expect, it } from "vitest";
import { buildPreviewSections, renderResumePlainText } from "../src/modules/resumeBuilder/document";
import {
  blankResumeContent,
  defaultResumeLayout,
  mergeResumeContent,
  mergeResumeLayout,
  normalizeResumeContent,
  normalizeResumeLayout,
  resumeContentSchema
} from "../src/modules/resumeBuilder/schema";
import { builtInTemplateKeys } from "../src/modules/resumeBuilder/template-registry";

describe("resume builder content contract", () => {
  it("renders saved content only and omits empty entries", () => {
    const content = normalizeResumeContent({
      ...blankResumeContent,
      contact: { name: "Ada Lovelace" },
      experience: [{ id: "role-1" }],
      education: [{ id: "education-1", institution: "Analytical Society" }]
    });

    const text = renderResumePlainText(content);

    expect(text).toContain("Ada Lovelace");
    expect(text).toContain("Analytical Society");
    expect(text).not.toContain("Your name");
    expect(text).not.toContain("Company name");
    expect(text).not.toContain("Experience");
  });

  it("defaults new sections when loading an older saved ResumeContent value", () => {
    const oldContent = normalizeResumeContent({
      contact: { name: "Ada Lovelace" },
      summary: "",
      education: [],
      experience: [],
      skills: []
    });

    expect(oldContent.projects).toEqual([]);
    expect(oldContent.certifications).toEqual([]);
    expect(oldContent.awards).toEqual([]);
    expect(oldContent.languages).toEqual([]);
    expect(oldContent.customSections).toEqual([]);
  });

  it("defaults omitted optional-section arrays in the Zod schema", () => {
    const parsed = resumeContentSchema.parse({
      contact: { name: "Ada Lovelace" },
      education: [],
      experience: [],
      skills: []
    });

    expect(parsed.projects).toEqual([]);
    expect(parsed.certifications).toEqual([]);
    expect(parsed.awards).toEqual([]);
    expect(parsed.languages).toEqual([]);
    expect(parsed.customSections).toEqual([]);
  });

  it("normalizes legacy language and custom-section JSON without a migration", () => {
    const oldContent = normalizeResumeContent({
      ...blankResumeContent,
      languages: [{ id: "old-language", name: "English", proficiency: "Native" }],
      customSections: [{ id: "old-custom", title: "Publications", items: ["Published a research article"] }]
    });
    expect(oldContent.languages).toEqual([{ id: "old-language", language: "English", proficiency: "native" }]);
    expect(oldContent.customSections[0]?.entries[0]).toMatchObject({ title: "Published a research article", bullets: [] });
  });

  it("enforces custom section title length, entry uniqueness, and the six-section limit", () => {
    const withSections = (length: number) => ({ ...blankResumeContent, customSections: Array.from({ length }, (_, index) => ({ id: `custom-${index}`, title: "Publications", entries: [] })) });
    expect(normalizeResumeContent(withSections(6)).customSections).toHaveLength(6);
    expect(() => normalizeResumeContent(withSections(7))).toThrow();
    expect(() => normalizeResumeContent({
      ...blankResumeContent,
      customSections: [{ id: "custom-one", title: "x".repeat(41), entries: [] }]
    })).toThrow();
    expect(() => normalizeResumeContent({
      ...blankResumeContent,
      customSections: [{ id: "custom-one", title: "Publications", entries: [{ id: "dup", title: "A" }, { id: "dup", title: "B" }] }]
    })).toThrow("customSections.custom-one.entries contains duplicate IDs");
  });

  it("continues to read existing optional-section JSON aliases without a data migration", () => {
    const existingContent = normalizeResumeContent({
      ...blankResumeContent,
      projects: [{ id: "legacy-project", name: "Legacy project", description: "Existing project note", technologies: ["Python"] }],
      certifications: [{ id: "legacy-cert", name: "Legacy credential", issuer: "Example Institute", date: "2021" }],
      awards: [{ id: "legacy-award", name: "Legacy recognition", issuer: "Example Group", date: "2020", details: "Existing award note" }]
    });
    const text = renderResumePlainText(existingContent);

    expect(text).toContain("Existing project note");
    expect(text).toContain("Legacy credential");
    expect(text).toContain("2021");
    expect(text).toContain("Legacy recognition");
    expect(text).toContain("Existing award note");
  });

  it("accepts HTTP(S) section URLs and rejects other protocols", () => {
    expect(() => normalizeResumeContent({
      ...blankResumeContent,
      projects: [{ id: "project-1", name: "Site", url: "https://example.com", bullets: [] }]
    })).not.toThrow();
    expect(() => normalizeResumeContent({
      ...blankResumeContent,
      certifications: [{ id: "cert-1", name: "Cloud", issuer: "Example", url: "ftp://example.com/cert" }]
    })).toThrow();
  });

  it("keeps skill categories as separate preview blocks", () => {
    const content = normalizeResumeContent({
      ...blankResumeContent,
      contact: { name: "Ada Lovelace" },
      skills: [
        { id: "skills-1", category: "Languages", items: ["TypeScript", "Python"] },
        { id: "skills-2", category: "Frontend", items: ["React"] }
      ]
    });

    const sections = buildPreviewSections(content);
    const skills = sections.find((section) => section.key === "skills");

    expect(skills?.items).toEqual([
      { id: "skills-1", title: "Languages", details: "TypeScript, Python" },
      { id: "skills-2", title: "Frontend", details: "React" }
    ]);
  });

  it("renders projects, certifications, and awards through ordered shared preview entries", () => {
    const content = normalizeResumeContent({
      ...blankResumeContent,
      projects: [{
        id: "project-1", name: "Launch Portal", role: "Product lead", startDate: "2023", endDate: "2024",
        url: "https://example.com/project", technologies: ["React", "TypeScript"], bullets: ["Reduced onboarding time by 20%"]
      }],
      certifications: [{ id: "cert-1", name: "Cloud Architect", issuer: "Example Institute", issueDate: "2024", credentialId: "CA-1" }],
      awards: [{ id: "award-1", title: "Innovation Award", issuer: "Example Institute", date: "2022", description: "Recognized for product delivery" }]
    });
    const sections = buildPreviewSections(content, ["awards", "projects", "certifications"]);
    const text = renderResumePlainText(content);

    expect(sections.map((section) => section.key)).toEqual(["awards", "projects", "certifications"]);
    expect(sections.find((section) => section.key === "projects")?.items[0]).toMatchObject({
      title: "Launch Portal", subtitle: "Product lead", technologies: ["React", "TypeScript"], bullets: ["Reduced onboarding time by 20%"]
    });
    expect(text).toContain("Technologies: React, TypeScript");
    expect(text).toContain("Cloud Architect");
    expect(text).toContain("Innovation Award");
  });

  it("renders Languages as one compact line and custom sections through shared entries", () => {
    const content = normalizeResumeContent({
      ...blankResumeContent,
      languages: [
        { id: "lang-1", language: "English", proficiency: "native" },
        { id: "lang-2", language: "Mandarin", proficiency: "fluent" }
      ],
      customSections: [{ id: "publications", title: "Publications", entries: [
        { id: "publication-1", title: "A Study", subtitle: "Journal", startDate: "2022", endDate: "2023", bullets: ["Published findings"] }
      ] }]
    });
    const sections = buildPreviewSections(content, ["custom:publications", "languages"]);
    expect(sections.map((section) => section.key)).toEqual(["custom:publications", "languages"]);
    expect(sections.find((section) => section.key === "languages")?.items).toEqual([{ id: "languages-line", details: "English (Native) · Mandarin (Fluent)" }]);
    expect(sections.find((section) => section.key === "custom:publications")?.items[0]).toMatchObject({ title: "A Study", subtitle: "Journal", meta: "2022 – 2023", bullets: ["Published findings"] });
  });

  it("omits empty custom sections and empty custom entries", () => {
    const content = normalizeResumeContent({
      ...blankResumeContent,
      customSections: [
        { id: "empty-section", title: "Empty", entries: [{ id: "empty-entry", title: "", bullets: [] }] },
        { id: "kept-section", title: "Notes", entries: [{ id: "kept-entry", title: "Public talk", bullets: [] }] }
      ]
    });
    expect(buildPreviewSections(content).map((section) => section.key)).toEqual(["custom:kept-section"]);
  });

  it("omits new optional sections when their entries are empty", () => {
    const content = normalizeResumeContent({
      ...blankResumeContent,
      projects: [{ id: "project-1", name: "", bullets: [] }],
      certifications: [{ id: "cert-1", name: "", issuer: "" }],
      awards: [{ id: "award-1", title: "" }]
    });

    expect(buildPreviewSections(content).map((section) => section.key)).not.toEqual(expect.arrayContaining(["projects", "certifications", "awards"]));
    expect(renderResumePlainText(content)).not.toContain("Projects");
    expect(renderResumePlainText(content)).not.toContain("Certifications");
    expect(renderResumePlainText(content)).not.toContain("Awards");
  });

  it("merges a partial contact update without dropping other saved facts", () => {
    const current = normalizeResumeContent({
      ...blankResumeContent,
      contact: { name: "Ada Lovelace", email: "ada@example.com" },
      summary: "Mathematician"
    });

    const updated = mergeResumeContent(current, { contact: { headline: "Software engineer" } });

    expect(updated.contact).toMatchObject({
      name: "Ada Lovelace",
      email: "ada@example.com",
      headline: "Software engineer"
    });
    expect(updated.summary).toBe("Mathematician");
  });

  it("rejects duplicate repeatable-entry IDs", () => {
    expect(() => normalizeResumeContent({
      ...blankResumeContent,
      education: [{ id: "same" }, { id: "same" }]
    })).toThrow("education contains duplicate IDs");
  });
});

describe("resume builder layout contract", () => {
  it("fills safe defaults for a new builder resume", () => {
    expect(normalizeResumeLayout({})).toEqual(defaultResumeLayout);
    expect(normalizeResumeLayout({}).pageMargin).toEqual({ top: 18, bottom: 18, left: 16, right: 16 });
    expect(defaultResumeLayout.sectionOrder.slice(defaultResumeLayout.sectionOrder.indexOf("skills") + 1, defaultResumeLayout.sectionOrder.indexOf("skills") + 4)).toEqual(["projects", "certifications", "awards"]);
    expect(normalizeResumeLayout({ sectionOrder: ["summary", "custom:publications"] }).sectionOrder).toEqual(["summary", "custom:publications"]);
  });

  it("accepts 10–30 mm margins and rejects values outside that range", () => {
    expect(normalizeResumeLayout({ pageMargin: { top: 10, bottom: 30, left: 10, right: 30 } }).pageMargin).toEqual({
      top: 10, bottom: 30, left: 10, right: 30
    });
    expect(() => normalizeResumeLayout({ pageMargin: { top: 9, bottom: 18, left: 16, right: 16 } })).toThrow();
    expect(() => normalizeResumeLayout({ pageMargin: { top: 31, bottom: 18, left: 16, right: 16 } })).toThrow();
  });

  it("keeps spellcheck settings in the layout and fills them for old resumes", () => {
    const layout = normalizeResumeLayout({ templateKey: "classic" });

    expect(layout.spellcheckLanguage).toBe("en-US");
    expect(layout.ignoredSpellcheckRules).toEqual([]);
    expect(layout.spellcheckDictionaryWords).toEqual([]);
    expect(normalizeResumeLayout({
      spellcheckLanguage: "en-GB",
      ignoredSpellcheckRules: ["RULE_ONE"],
      spellcheckDictionaryWords: ["TypeScript"]
    })).toMatchObject({
      spellcheckLanguage: "en-GB",
      ignoredSpellcheckRules: ["RULE_ONE"],
      spellcheckDictionaryWords: ["TypeScript"]
    });
  });

  it("keeps the example a resume was started from, and leaves it out otherwise", () => {
    const layout = normalizeResumeLayout({ exampleKey: "accountant" });
    expect(layout.exampleKey).toBe("accountant");
    expect(mergeResumeLayout(layout, { accentColor: "teal" }).exampleKey).toBe("accountant");
    expect(normalizeResumeLayout({})).not.toHaveProperty("exampleKey");
    expect(() => normalizeResumeLayout({ exampleKey: "Which books you close, how often." })).toThrow();
  });

  it("normalizes legacy spacing keys when loading a saved resume", () => {
    expect(normalizeResumeLayout({
      spacingKey: "tight",
      paragraphSpacingKey: "generous",
      lineSpacingKey: "standard"
    })).toMatchObject({
      sectionSpacing: 10,
      paragraphSpacing: 7,
      lineSpacing: 1.35
    });
  });

  it("migrates legacy typography values to bundled font keys", () => {
    expect(normalizeResumeLayout({ typographyKey: "Modern sans" }).typographyKey).toBe("inter");
    expect(normalizeResumeLayout({ typographyKey: "classic-serif" }).typographyKey).toBe("lora");
  });

  it("rejects unsupported templates and duplicate section order", () => {
    expect(() => normalizeResumeLayout({ templateKey: "unknown" })).toThrow();
    expect(() => normalizeResumeLayout({ sectionOrder: ["skills", "skills"] })).toThrow();
  });

  it("persists a custom section position in layout.sectionOrder", () => {
    const ordered = mergeResumeLayout(normalizeResumeLayout({}), {
      sectionOrder: ["summary", "custom:publications", "experience", "education", "skills", "projects", "certifications", "awards", "languages"]
    });
    expect(ordered.sectionOrder[1]).toBe("custom:publications");
    expect(normalizeResumeLayout(ordered).sectionOrder).toEqual(ordered.sectionOrder);
  });

  it("accepts every template registered by the API", () => {
    for (const templateKey of builtInTemplateKeys) {
      expect(normalizeResumeLayout({ templateKey }).templateKey).toBe(templateKey);
    }
  });
});
