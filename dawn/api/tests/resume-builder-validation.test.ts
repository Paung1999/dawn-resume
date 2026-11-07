import { describe, expect, it } from "vitest";
import type { ResumeContent } from "../src/modules/resumeBuilder/schema";
import { validateResume } from "../src/modules/resumeBuilder/validation";

function resume(overrides: Partial<ResumeContent> = {}): ResumeContent {
  return {
    contact: { name: "Ada Lovelace", headline: "Analyst" },
    summary: "",
    education: [],
    experience: [],
    skills: [],
    projects: [],
    certifications: [],
    awards: [],
    languages: [],
    customSections: [],
    ...overrides
  };
}

describe("validateResume", () => {
  it("flags bracket, brace, and common draft placeholders in any resume text", () => {
    const issues = validateResume(resume({
      contact: { name: "Ada Lovelace", headline: "TBD" },
      summary: "[provide details]",
      experience: [{ id: "role-1", title: "Analyst", current: true, bullets: [
        "Followed {internal process} and improved controls.",
        "Improved compliance by XX%.",
        "[specify compliance measures]",
        "Reached [X] in a delivery target."
      ] }],
      education: [{ id: "education-1", degree: "BSc", details: "lorem ipsum", inProgress: true }]
    }));

    expect(issues.filter((issue) => issue.rule === "placeholder-text")).toHaveLength(7);
    expect(issues.filter((issue) => issue.severity === "error")).toHaveLength(7);
  });

  it("flags duplicate and near-duplicate bullets within and across experience entries", () => {
    const issues = validateResume(resume({
      experience: [
        { id: "role-1", title: "Analyst", current: true, bullets: [
          "Prepared monthly compliance reports for six teams.",
          "PREPARED monthly compliance reports for six teams!",
          "Prepared monthly compliance reports for six team."
        ] },
        { id: "role-2", title: "Associate", current: true, bullets: [
          "Leveraged Finance Manager experience supporting leveraged finance matters.",
          "Leveraged Finance Manager experience supporting leveraged finance matters."
        ] }
      ]
    }));

    expect(issues.filter((issue) => issue.rule === "duplicate-bullet")).toHaveLength(3);
    expect(issues.filter((issue) => issue.rule === "duplicate-bullet").every((issue) => issue.severity === "error")).toBe(true);
  });

  it("checks new project bullets for placeholders and duplicates across section entries", () => {
    const issues = validateResume(resume({
      experience: [{ id: "role-1", title: "Analyst", current: true, bullets: ["Improved onboarding by 20% across five teams."] }],
      projects: [{ id: "project-1", name: "Onboarding", technologies: [], bullets: [
        "Improved onboarding by 20% across five teams!",
        "[provide details about project outcome]"
      ] }]
    }));

    expect(issues.filter((issue) => issue.rule === "duplicate-bullet")).toHaveLength(1);
    expect(issues.find((issue) => issue.rule === "duplicate-bullet")?.location).toEqual({ step: "additional", entryId: "project-1", field: "bullets[0]" });
    expect(issues.find((issue) => issue.rule === "placeholder-text")?.location).toEqual({ step: "additional", entryId: "project-1", field: "bullets[1]" });
  });

  it("validates reversed project dates but permits omitted project end dates", () => {
    const issues = validateResume(resume({
      projects: [
        { id: "reversed-project", name: "Project", startDate: "2024", endDate: "2023", technologies: [], bullets: [] },
        { id: "missing-project-end", name: "Unfinished project", technologies: [], bullets: [] }
      ],
      certifications: [{ id: "reversed-cert", name: "Certificate", issuer: "Institute", issueDate: "2025", expiryDate: "2024" }]
    }));

    expect(issues.filter((issue) => issue.rule === "end-before-start").map((issue) => issue.location)).toEqual([
      { step: "additional", entryId: "reversed-project", field: "endDate" },
      { step: "additional", entryId: "reversed-cert", field: "expiryDate" }
    ]);
    expect(issues.some((issue) => issue.rule === "missing-end-date" && issue.location.entryId === "missing-project-end")).toBe(false);
  });

  it("flags empty project, certification, and award entries in the additional step", () => {
    const issues = validateResume(resume({
      projects: [{ id: "empty-project", name: "", technologies: [], bullets: [] }],
      certifications: [{ id: "empty-cert", name: "", issuer: "" }],
      awards: [{ id: "empty-award", title: "" }]
    }));
    expect(issues).toHaveLength(3);
    expect(issues.map((issue) => issue.location.step)).toEqual(["additional", "additional", "additional"]);
  });

  it("checks custom-section titles, entry placeholders, duplicate bullets, empty entries, and dates", () => {
    const issues = validateResume(resume({
      experience: [{ id: "role", title: "Analyst", current: true, bullets: ["Prepared audit reports across six teams."] }],
      languages: [{ id: "language", language: "English", proficiency: "native" }],
      customSections: [{ id: "custom-publications", title: "[specify section]", entries: [
        { id: "custom-entry-1", title: "Research", subtitle: undefined, startDate: "2024", endDate: "2023", bullets: ["Prepared audit reports across six teams!", "[provide details]"] },
        { id: "custom-entry-empty", title: "", subtitle: undefined, startDate: undefined, endDate: undefined, bullets: [] }
      ] }]
    }));

    expect(issues.some((issue) => issue.rule === "placeholder-text" && issue.location.entryId === "custom-publications" && issue.location.field === "title")).toBe(true);
    expect(issues.some((issue) => issue.rule === "placeholder-text" && issue.location.entryId === "custom-entry-1" && issue.location.field === "bullets[1]")).toBe(true);
    expect(issues.some((issue) => issue.rule === "duplicate-bullet" && issue.location.entryId === "custom-entry-1")).toBe(true);
    expect(issues.some((issue) => issue.rule === "end-before-start" && issue.location.entryId === "custom-entry-1")).toBe(true);
    expect(issues.some((issue) => issue.rule === "empty-entry" && issue.location.entryId === "custom-entry-empty")).toBe(true);
  });

  it("flags an end date before the start date and a missing end date on a non-current entry", () => {
    const issues = validateResume(resume({
      experience: [
        { id: "reversed", title: "Analyst", startDate: "Jan 2022", endDate: "Dec 2021", bullets: [] },
        { id: "missing", title: "Associate", employer: "Example Bank", startDate: "2020", bullets: [] },
        { id: "current", title: "Current role", current: true, startDate: "2024", bullets: [] }
      ]
    }));

    expect(issues.map((issue) => issue.rule)).toEqual(["end-before-start", "missing-end-date"]);
    expect(issues.every((issue) => issue.severity === "error")).toBe(true);
  });

  it("requires an end date for completed education unless it is marked in progress", () => {
    const issues = validateResume(resume({
      education: [
        { id: "finished", degree: "BSc", institution: "University", startDate: "2020" },
        { id: "ongoing", degree: "MSc", institution: "University", inProgress: true, startDate: "2024" }
      ]
    }));

    expect(issues.map((issue) => issue.rule)).toEqual(["missing-end-date"]);
    expect(issues[0]?.location).toEqual({ step: "education", entryId: "finished", field: "endDate" });
  });

  it("warns when a bullet only repeats the title, employer, location, or dates", () => {
    const issues = validateResume(resume({
      experience: [{
        id: "role-1",
        title: "Leveraged Finance Manager",
        employer: "Example Bank",
        location: "London",
        startDate: "2020",
        endDate: "2023",
        bullets: ["Leveraged Finance Manager experience", "Example Bank", "London", "2020 to 2023"]
      }]
    }));

    expect(issues.filter((issue) => issue.rule === "metadata-only-bullet")).toHaveLength(4);
    expect(issues.filter((issue) => issue.rule === "metadata-only-bullet").every((issue) => issue.severity === "warning")).toBe(true);
  });

  it("warns for third-person summary language, a name-led summary, and filler adjectives", () => {
    const issues = validateResume(resume({
      contact: { name: "Alice" },
      summary: "Alice is a seasoned analyst. She has supported compliance reviews. She is hardworking and results-driven."
    }));

    expect(issues.map((issue) => issue.rule).sort()).toEqual(["summary-filler", "summary-name", "summary-pronouns"]);
    expect(issues.every((issue) => issue.severity === "warning")).toBe(true);
  });

  it("warns for entries that the document renderer skips", () => {
    const issues = validateResume(resume({
      experience: [{ id: "empty-experience", bullets: [] }],
      education: [{ id: "empty-education" }],
      skills: [{ id: "empty-skills", category: "Tools", items: [] }],
      projects: [{ id: "empty-project", name: "", bullets: [], technologies: [] }],
      certifications: [{ id: "empty-certification", name: "", issuer: "" }],
      awards: [{ id: "empty-award", title: "" }],
      languages: [{ id: "empty-language", language: "", proficiency: "basic" }],
      customSections: [{ id: "empty-custom", title: "Notes", entries: [] }]
    }));

    expect(issues).toHaveLength(8);
    expect(issues.every((issue) => issue.rule === "empty-entry" && issue.severity === "warning")).toBe(true);
  });
});
