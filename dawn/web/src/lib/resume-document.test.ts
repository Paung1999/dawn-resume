import { documentPlainText, formatSkillGroupLine, normalizeSkillGroups, toDocumentView } from "./resume-document";

const libraryName = "Junior Software Developer";

describe("builder document preview model", () => {
  it("renders each skill category as its own labeled line", () => {
    const view = toDocumentView({
      skills: [
        { category: "Languages", items: ["JavaScript", "TypeScript"] },
        { category: "Frontend", items: ["React"] }
      ]
    });
    expect(view.documentText).toContain("Languages: JavaScript · TypeScript\nFrontend: React");
    expect(view.documentText).not.toMatch(/TypeScript Frontend/);
    expect(formatSkillGroupLine(view.skillGroups[0])).toBe("Languages: JavaScript · TypeScript");
  });

  it("omits empty experience placeholders", () => {
    const empty = toDocumentView({ experience: [] });
    expect(empty.hasExperience).toBe(false);
    expect(empty.documentText).not.toMatch(/Job title|Company|Role title|Add your first role/);

    const populated = toDocumentView({
      experience: [{ title: "Engineer", company: "Acme", bullets: ["Shipped"] }]
    });
    expect(populated.documentText).toContain("Engineer, Acme");
    expect(populated.documentText).toContain("• Shipped");
  });

  it("never falls back to the library name for the header", () => {
    const view = toDocumentView({ contact: { name: "", headline: "" } });
    expect(view.headerName).toBe("");
    expect(view.documentText).not.toContain(libraryName);
    expect(documentPlainText({ contact: { name: "Ada Lovelace" } })).toContain("Ada Lovelace");
  });

  it("accepts a legacy flat skill list", () => {
    expect(normalizeSkillGroups(["React", "Node"])).toEqual([{ category: "", items: ["React", "Node"] }]);
  });
});
