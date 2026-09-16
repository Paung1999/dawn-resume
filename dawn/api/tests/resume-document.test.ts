import { describe, expect, it } from "vitest";
import { documentPlainText, formatSkillGroupLine, normalizeSkillGroups, toDocumentView } from "../src/services/resumeExport/documentModel";
import { renderDocx, renderPdf } from "../src/services/resumeExport/render";

const libraryName = "Junior Software Developer";

describe("resume document rendering", () => {
  it("renders each skill category as its own labeled line", () => {
    const view = toDocumentView({
      skills: [
        { category: "Languages", items: ["JavaScript", "TypeScript"] },
        { category: "Frontend", items: ["React"] }
      ]
    });
    expect(view.skillGroups).toHaveLength(2);
    expect(formatSkillGroupLine(view.skillGroups[0])).toBe("Languages: JavaScript · TypeScript");
    expect(formatSkillGroupLine(view.skillGroups[1])).toBe("Frontend: React");
    expect(view.documentText).toContain("Languages: JavaScript · TypeScript\nFrontend: React");
    expect(view.documentText).not.toMatch(/TypeScript Frontend/);
  });

  it("renders a single category on one labeled row", () => {
    const view = toDocumentView({
      skills: [{ category: "Tools", items: ["Git", "Docker"] }]
    });
    expect(view.documentText).toContain("Tools: Git · Docker");
  });

  it("omits empty skill groups and keeps populated ones", () => {
    const view = toDocumentView({
      skills: [
        { category: "Empty", items: [] },
        { category: "Frontend", items: ["React"] }
      ]
    });
    expect(view.skillGroups).toEqual([{ category: "Frontend", items: ["React"] }]);
  });

  it("renders uncategorized skills without a fake heading", () => {
    const view = toDocumentView({
      skills: [{ category: "", items: ["Excel"] }]
    });
    expect(formatSkillGroupLine(view.skillGroups[0])).toBe("Excel");
    expect(view.documentText).not.toContain(":");
  });

  it("normalizes a legacy flat skill list into one group", () => {
    expect(normalizeSkillGroups(["React", "Node"])).toEqual([{ category: "", items: ["React", "Node"] }]);
    const view = toDocumentView({ skills: ["React", "Node"] });
    expect(view.documentText).toContain("React · Node");
  });

  it("omits empty experience and placeholder copy from the document", () => {
    const empty = toDocumentView({ experience: [] });
    expect(empty.hasExperience).toBe(false);
    expect(empty.documentText).not.toContain("EXPERIENCE");
    expect(empty.documentText).not.toMatch(/Job title|Company|Role title/);

    const blankRole = toDocumentView({
      experience: [{ title: "", company: "", location: "", startDate: "", endDate: "", bullets: [] }]
    });
    expect(blankRole.hasExperience).toBe(false);
    expect(blankRole.documentText).not.toContain("Role title");
    expect(blankRole.documentText).not.toContain("Company");
  });

  it("renders only saved experience fields", () => {
    const partial = toDocumentView({
      experience: [{ title: "Engineer", company: "", location: "", startDate: "", endDate: "", bullets: [] }]
    });
    expect(partial.documentText).toContain("Engineer");
    expect(partial.documentText).not.toContain("Company");

    const populated = toDocumentView({
      experience: [{
        title: "Senior Engineer",
        company: "Bright Pixel",
        startDate: "2022",
        current: true,
        bullets: ["Shipped the editor."]
      }]
    });
    expect(populated.documentText).toContain("Senior Engineer, Bright Pixel");
    expect(populated.documentText).toContain("• Shipped the editor.");
  });

  it("omits empty education and project stand-ins", () => {
    const view = toDocumentView({
      education: [{ degree: "", school: "" }],
      projects: [{ name: "", description: "", bullets: [] }]
    });
    expect(view.documentText).not.toContain("Degree");
    expect(view.documentText).not.toContain("Project name");
    expect(view.documentText).not.toContain("EDUCATION");
    expect(view.documentText).not.toContain("PROJECTS");
  });

  it("never uses the library name as the document header", () => {
    const emptyHeader = toDocumentView({ contact: { name: "", headline: "" } });
    expect(emptyHeader.headerName).toBe("");
    expect(emptyHeader.documentText).not.toContain(libraryName);

    const named = toDocumentView({
      contact: { name: "Ada Lovelace", headline: "Software engineer" }
    });
    expect(named.headerName).toBe("Ada Lovelace");
    expect(named.headerHeadline).toBe("Software engineer");
    expect(named.documentText.startsWith("Ada Lovelace")).toBe(true);

    const nameOnly = toDocumentView({
      contact: { name: "Ada Lovelace", headline: "" }
    });
    expect(nameOnly.documentText).toBe("Ada Lovelace");
    expect(documentPlainText({ contact: { name: "" } })).not.toContain("Target: PM intern");
  });
});

describe("resume exports", () => {
  const populated = {
    name: "Senior Product Engineer",
    templateKey: "modern",
    contentJson: {
      contact: {
        name: "Dawn Demo",
        headline: "Product-minded full-stack engineer",
        email: "demo@example.com",
        location: "Yangon, Myanmar"
      },
      summary: "Engineer who turns complex product problems into clear, measurable outcomes.",
      experience: [{
        title: "Senior Engineer",
        company: "Bright Pixel",
        startDate: "2022",
        current: true,
        bullets: ["Improved checkout conversion by 18%."]
      }],
      education: [{ degree: "BSc Computer Science", school: "Dawn University" }],
      skills: [
        { category: "Languages", items: ["TypeScript"] },
        { category: "Frontend", items: ["React"] }
      ],
      projects: [{ name: "Dawn", description: "Resume intelligence for the next chapter.", bullets: ["Built a structured editor."] }],
      certifications: ["AWS Certified Developer"],
      awards: [],
      languages: ["English"]
    }
  };

  it("renders a valid PDF document", async () => {
    const buffer = await renderPdf(populated);
    expect(buffer.subarray(0, 8).toString("ascii")).toBe("%PDF-1.3");
    expect(buffer.length).toBeGreaterThan(500);
  });

  it("renders a valid DOCX zip package", async () => {
    const buffer = await renderDocx(populated);
    expect(buffer.subarray(0, 4).toString("hex")).toBe("504b0304");
    expect(buffer.length).toBeGreaterThan(1000);
  });

  it("does not put the library name in the PDF title when contact name is empty", async () => {
    const buffer = await renderPdf({
      name: libraryName,
      templateKey: "classic",
      contentJson: { contact: { name: "" } }
    });
    const raw = buffer.toString("latin1");
    expect(raw).not.toContain(libraryName);
    expect(raw).toMatch(/\/Title \d+ 0 R/);
    expect(raw).toContain("(Resume)");
  });
});
