import type { BuilderContent } from "@/lib/types";

/** The Skills group choice meaning "add a new 'Skills' group". */
export const NEW_GROUP = "__new__";

const ACRONYMS = new Set(["sql", "aws", "gcp", "gaap", "ifrs", "cpa", "acca", "seo", "crm", "erp", "kpi", "ux", "ui", "qa", "hr", "api", "html", "css", "sap", "bi", "ai", "ml", "nlp", "etl"]);

/** Turns a keyword such as "accounts payable" or "sql" into how it would appear on a resume. */
export function skillLabel(term: string) {
  return term.split(" ").map((word) => {
    if (ACRONYMS.has(word) || word.includes("/")) return word.toUpperCase();
    return word.charAt(0).toUpperCase() + word.slice(1);
  }).join(" ");
}

export type SkillChoice = { label: string; groupId: string };
export type BulletChoice = { keyword: string; text: string };

/** The checked content with the user's chosen skills and rewordings applied. The input is not changed. */
export function applyChoices(base: BuilderContent, skills: Map<string, SkillChoice>, bullets: Map<string, BulletChoice>): BuilderContent {
  const groups = base.skills.map((group) => ({ ...group, items: [...group.items] }));
  for (const choice of skills.values()) {
    const label = choice.label.trim();
    if (!label) continue;
    let group = groups.find((candidate) => candidate.id === choice.groupId);
    if (!group) {
      group = groups.find((candidate) => candidate.id === "skills-tailored");
      if (!group) {
        group = { id: "skills-tailored", category: "Skills", items: [] };
        groups.push(group);
      }
    }
    if (!group.items.some((item) => item.toLowerCase() === label.toLowerCase())) group.items.push(label);
  }
  const experience = base.experience.map((entry) => ({
    ...entry,
    bullets: entry.bullets?.map((bullet, index) => bullets.get(`${entry.id}:${index}`)?.text ?? bullet)
  }));
  return { ...base, skills: groups, experience };
}
