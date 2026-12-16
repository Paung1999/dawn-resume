import type { BuilderContact, BuilderContent, BuilderEducationEntry, BuilderExperienceEntry, BuilderSkillGroup } from "./types";

/**
 * Rules for editing a Builder resume on the phone. Ids, messages, and checks match
 * web/src/components/builder-stage-rules.ts, so a resume looks the same whichever app edited it last.
 */

export type ResumeSection = "heading" | "summary" | "experience" | "education" | "skills";

export const RESUME_SECTIONS: Array<{ key: ResumeSection; label: string }> = [
  { key: "heading", label: "Heading" },
  { key: "summary", label: "Summary" },
  { key: "experience", label: "Experience" },
  { key: "education", label: "Education" },
  { key: "skills", label: "Skills" }
];

export function isResumeSection(value: unknown): value is ResumeSection {
  return RESUME_SECTIONS.some((section) => section.key === value);
}

export function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function isPopulated(value: string | undefined): boolean {
  return Boolean(value?.trim());
}

export function moveItem<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (target < 0 || target >= items.length) return items;
  const copy = [...items];
  [copy[index], copy[target]] = [copy[target], copy[index]];
  return copy;
}

export function entryHasContent(entry: object): boolean {
  return Object.entries(entry).some(([key, value]) => {
    if (key === "id" || typeof value === "boolean") return false;
    return Array.isArray(value)
      ? value.some((item) => typeof item === "string" && isPopulated(item))
      : typeof value === "string" && isPopulated(value);
  });
}

export function emailError(value: string | undefined): string | undefined {
  return !isPopulated(value) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value!.trim()) ? undefined : "Enter a valid email address.";
}

export function phoneError(value: string | undefined): string | undefined {
  return !isPopulated(value) || /^[+()\d\s.-]{7,60}$/.test(value!.trim()) ? undefined : "Enter a valid phone number.";
}

export function linkError(link: { label: string; url: string }): string | undefined {
  if (!isPopulated(link.label) || !isPopulated(link.url)) return "Add both a label and a URL, or remove this link.";
  return /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(link.url.trim()) ? undefined : "Enter a valid URL, including https://.";
}

/** Problems the API would refuse. Anything else, such as a missing phone number, can be saved and finished later. */
export function headingErrors(contact: BuilderContact): string[] {
  return [
    emailError(contact.email),
    phoneError(contact.phone),
    ...(contact.links ?? []).map(linkError)
  ].filter((error): error is string => Boolean(error));
}

export function experienceEntryError(entry: BuilderExperienceEntry): string | undefined {
  if (!entryHasContent(entry)) return undefined;
  if (!isPopulated(entry.title)) return "Add the job title.";
  if (!isPopulated(entry.employer)) return "Add the employer.";
  return undefined;
}

export function educationEntryError(entry: BuilderEducationEntry): string | undefined {
  if (!entryHasContent(entry)) return undefined;
  if (!isPopulated(entry.degree)) return "Add a degree or qualification.";
  if (!isPopulated(entry.institution)) return "Add the institution.";
  return undefined;
}

/** Leaves out bullets and entries that were added but never filled in. */
export function cleanExperience(entries: BuilderExperienceEntry[]): BuilderExperienceEntry[] {
  return entries.filter(entryHasContent).map((entry) => ({ ...entry, bullets: (entry.bullets ?? []).filter(isPopulated) }));
}

export function cleanEducation(entries: BuilderEducationEntry[]): BuilderEducationEntry[] {
  return entries.filter(entryHasContent);
}

/** A skill group while it is edited: the skills are one comma-separated text, so typing a comma feels natural. */
export type SkillGroupDraft = { id: string; category: string; text: string };

export function skillDrafts(groups: BuilderSkillGroup[]): SkillGroupDraft[] {
  return groups.map((group) => ({ id: group.id, category: group.category, text: group.items.filter(isPopulated).join(", ") }));
}

export function parseSkillText(text: string): string[] {
  const seen = new Set<string>();
  return text.split(/[,\n]/).map((item) => item.trim()).filter((item) => {
    const key = item.toLowerCase();
    if (!item || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function cleanSkills(drafts: SkillGroupDraft[]): BuilderSkillGroup[] {
  return drafts
    .map((draft) => ({ id: draft.id, category: draft.category.trim(), items: parseSkillText(draft.text) }))
    .filter((group) => group.category || group.items.length);
}

function count(amount: number, word: string, pluralWord = `${word}s`): string {
  return `${amount} ${amount === 1 ? word : pluralWord}`;
}

/** The one-line description of a section in the resume's section list. */
export function sectionSummary(section: ResumeSection, content: BuilderContent): string {
  if (section === "heading") {
    return [content.contact.name, content.contact.headline].filter(isPopulated).join(" · ") || "Not started";
  }
  if (section === "summary") return content.summary.trim() || "Not started";
  if (section === "skills") {
    const skills = content.skills.reduce((total, group) => total + group.items.filter(isPopulated).length, 0);
    return skills ? count(skills, "skill") : "Not started";
  }
  if (section === "experience") {
    const entries = content.experience.filter(entryHasContent);
    if (!entries.length) return "Not started";
    const first = [entries[0].title, entries[0].employer].filter(isPopulated).join(", ");
    return `${count(entries.length, "role")}${first ? ` · ${first}` : ""}`;
  }
  const entries = content.education.filter(entryHasContent);
  return entries.length ? count(entries.length, "entry", "entries") : "Not started";
}

/** Sections that have content but can only be edited on the web. */
export function webOnlySections(content: BuilderContent): string[] {
  return [
    content.projects.length ? "projects" : "",
    content.certifications.length ? "certifications" : "",
    content.awards.length ? "awards" : "",
    content.languages.length ? "languages" : "",
    content.customSections.length ? "custom sections" : ""
  ].filter(Boolean);
}

/** Template names and which show a photo, from web/src/lib/template-registry.ts. A test keeps the two in step. */
export const TEMPLATES: Record<string, { name: string; supportsPhoto?: boolean }> = {
  executive: { name: "Executive" },
  sidebar: { name: "Sidebar", supportsPhoto: true },
  timeline: { name: "Timeline" },
  bold_header: { name: "Bold Header", supportsPhoto: true },
  portrait: { name: "Portrait", supportsPhoto: true },
  horizon: { name: "Horizon", supportsPhoto: true },
  studio: { name: "Studio", supportsPhoto: true },
  clarity: { name: "Clarity" },
  classic: { name: "Classic" },
  ledger_finance: { name: "Ledger" },
  modern_left_date: { name: "Modern" },
  compact_onepage: { name: "Compact" },
  modern: { name: "Modern (legacy)" },
  editorial: { name: "Editorial" },
  minimal: { name: "Minimal" },
  signal: { name: "Signal" },
  atelier: { name: "Atelier" },
  ledger: { name: "Ledger (legacy)" },
  split: { name: "Artistic" },
  bloom: { name: "Bloom" },
  timeless: { name: "Timeless" }
};

export function templateName(key: string | undefined): string {
  return TEMPLATES[key ?? "classic"]?.name ?? TEMPLATES.classic.name;
}

/** A file name for an exported PDF: the resume's name without characters that phones or computers reject. */
export function pdfFileName(resumeName: string): string {
  const safe = resumeName.replace(/[\\/:*?"<>|\u0000-\u001F]/g, " ").replace(/\s+/g, " ").replace(/^[. ]+|[. ]+$/g, "").slice(0, 80).trim();
  return `${safe || "Resume"}.pdf`;
}
