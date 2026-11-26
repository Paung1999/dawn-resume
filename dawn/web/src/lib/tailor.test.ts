import { describe, expect, it } from "vitest";
import { applyChoices, NEW_GROUP, skillLabel, type BulletChoice, type SkillChoice } from "@/lib/tailor";
import type { BuilderContent } from "@/lib/types";

const base: BuilderContent = {
  contact: { name: "Mya" },
  summary: "",
  education: [],
  experience: [{ id: "exp-1", title: "Accountant", bullets: ["Reconciled accounts.", "Prepared payroll."] }],
  skills: [{ id: "software", category: "Software", items: ["Excel"] }],
  projects: [],
  certifications: [],
  awards: [],
  languages: [],
  customSections: []
};

describe("skill labels", () => {
  it("writes job keywords the way a resume would", () => {
    expect(skillLabel("sql")).toBe("SQL");
    expect(skillLabel("power bi")).toBe("Power BI");
    expect(skillLabel("node.js")).toBe("Node.js");
    expect(skillLabel("ci/cd")).toBe("CI/CD");
    expect(skillLabel("accounts payable")).toBe("Accounts Payable");
  });
});

describe("applying tailoring choices", () => {
  it("adds confirmed skills to the chosen group and skips ones already there", () => {
    const skills = new Map<string, SkillChoice>([
      ["sql", { label: "SQL", groupId: "software" }],
      ["excel", { label: "excel", groupId: "software" }]
    ]);

    const result = applyChoices(base, skills, new Map());

    expect(result.skills).toEqual([{ id: "software", category: "Software", items: ["Excel", "SQL"] }]);
  });

  it("creates one new Skills group for skills that need it, and ignores blank labels", () => {
    const skills = new Map<string, SkillChoice>([
      ["ifrs", { label: "IFRS", groupId: NEW_GROUP }],
      ["gaap", { label: "GAAP", groupId: NEW_GROUP }],
      ["blank", { label: "  ", groupId: NEW_GROUP }]
    ]);

    expect(applyChoices(base, skills, new Map()).skills[1]).toEqual({ id: "skills-tailored", category: "Skills", items: ["IFRS", "GAAP"] });
  });

  it("replaces only the chosen bullet and leaves the original content unchanged", () => {
    const bullets = new Map<string, BulletChoice>([["exp-1:1", { keyword: "payroll processing", text: "Handled payroll processing." }]]);
    const before = JSON.stringify(base);

    const result = applyChoices(base, new Map([["sql", { label: "SQL", groupId: "software" }]]), bullets);

    expect(result.experience[0].bullets).toEqual(["Reconciled accounts.", "Handled payroll processing."]);
    expect(JSON.stringify(base)).toBe(before);
  });
});
