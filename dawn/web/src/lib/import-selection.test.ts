import { describe, expect, it } from "vitest";
import { selectedContent } from "@/lib/import-selection";
import type { BuilderContent } from "@/lib/types";

const draft: BuilderContent = {
  contact: { name: "Mya Thandar", email: "mya@example.com" },
  summary: "Chartered accountant.",
  education: [{ id: "edu-1", degree: "B.Com" }],
  experience: [{ id: "exp-1", title: "Senior Accountant" }, { id: "exp-2", title: "Accountant" }],
  skills: [{ id: "skills-1", category: "Skills", items: ["IFRS"] }],
  projects: [],
  certifications: [{ id: "cert-1", name: "CPA", issuer: "AICPA" }],
  awards: [],
  languages: [{ id: "language-1", language: "Burmese", proficiency: "native" }],
  customSections: []
};

describe("choosing what to import", () => {
  it("keeps everything when nothing is unticked", () => {
    expect(selectedContent(draft, new Set())).toEqual(draft);
  });

  it("leaves out unticked sections and single entries, but always keeps contact details", () => {
    const result = selectedContent(draft, new Set(["summary", "experience:exp-2", "certifications", "languages:language-1"]));

    expect(result.contact).toEqual(draft.contact);
    expect(result.summary).toBe("");
    expect(result.experience.map((entry) => entry.id)).toEqual(["exp-1"]);
    expect(result.certifications).toEqual([]);
    expect(result.languages).toEqual([]);
    expect(result.education).toEqual(draft.education);
  });
});
