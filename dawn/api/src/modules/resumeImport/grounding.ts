import type { AiResumeImport } from "../../services/ai/types";
import { normalizeResumeContent, type ResumeContent } from "../resumeBuilder/schema";
import { Clipper, LIMITS, PROFICIENCY, type ImportDraft } from "./parser";

/**
 * Keeps only what the AI copied from the resume. Every value must appear in the original text
 * (compared on letters and digits only, so spacing, punctuation, and line breaks don't matter).
 * Anything the AI reworded or invented is dropped.
 */

function squash(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, "");
}

type GroundedSections = {
  contact: Partial<ResumeContent["contact"]>;
  summary?: string;
  experience: ResumeContent["experience"];
  education: ResumeContent["education"];
  skills: ResumeContent["skills"];
  projects: ResumeContent["projects"];
  certifications: ResumeContent["certifications"];
  awards: ResumeContent["awards"];
  languages: ResumeContent["languages"];
};

export type GroundedImport = { sections: GroundedSections; droppedValues: number; clipped: boolean };

export function groundImportDraft(ai: AiResumeImport, sourceText: string): GroundedImport {
  const source = squash(sourceText);
  const clip = new Clipper();
  let droppedValues = 0;

  /** Returns the value when it is in the resume, trimmed to the Builder limit; otherwise undefined. */
  const keep = (value: string | undefined, max: number) => {
    const trimmed = value?.trim();
    if (!trimmed) return undefined;
    const key = squash(trimmed);
    if (!key || !source.includes(key)) {
      droppedValues += 1;
      return undefined;
    }
    return clip.text(trimmed, max);
  };
  const keepList = (values: string[], max: number, maxItems: number) =>
    clip.list(values.map((value) => keep(value, max)).filter((value): value is string => Boolean(value)), maxItems);

  /** A link written in the resume, as a full https address; resumes often leave out "https://www.". */
  const groundedUrl = (value: string | undefined) => {
    const bare = value?.trim().replace(/^https?:\/\/(www\.)?/i, "");
    if (!bare || !keep(bare, 500)) return undefined;
    try {
      const url = new URL(/^https?:\/\//i.test(value!.trim()) ? value!.trim() : `https://${value!.trim()}`);
      return url.protocol === "https:" || url.protocol === "http:" ? url.toString().replace(/\/$/, "") : undefined;
    } catch {
      return undefined;
    }
  };

  const contact: GroundedSections["contact"] = {};
  if (ai.contact) {
    contact.name = keep(ai.contact.name, 160);
    contact.headline = keep(ai.contact.headline, LIMITS.short);
    contact.location = keep(ai.contact.location, LIMITS.location);
    const phone = keep(ai.contact.phone, 60);
    if (phone && /^[+()\d\s.-]{7,60}$/.test(phone)) contact.phone = phone;
    const email = keep(ai.contact.email, 320);
    if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) contact.email = email;
    const links = (ai.contact.links ?? []).flatMap((link) => {
      const url = groundedUrl(link.url);
      return url ? [{ label: (link.label?.trim() || "Website").slice(0, 80), url }] : [];
    });
    if (links.length) contact.links = links.slice(0, LIMITS.links);
  }

  const mentionsCurrent = /\b(present|current|now|today|ongoing)\b/i.test(sourceText);

  const experience = (ai.experience ?? []).map((entry, index) => ({
    id: `exp-${index + 1}`,
    title: keep(entry.title, LIMITS.short),
    employer: keep(entry.employer, LIMITS.short),
    location: keep(entry.location, LIMITS.location),
    startDate: keep(entry.startDate, LIMITS.date),
    endDate: keep(entry.endDate, LIMITS.date),
    current: entry.current && mentionsCurrent ? true : undefined,
    bullets: keepList(entry.bullets, LIMITS.bullet, LIMITS.bullets)
  })).filter((entry) => entry.title || entry.employer);

  const education = (ai.education ?? []).map((entry, index) => ({
    id: `edu-${index + 1}`,
    degree: keep(entry.degree, LIMITS.short),
    fieldOfStudy: keep(entry.fieldOfStudy, LIMITS.short),
    institution: keep(entry.institution, LIMITS.short),
    location: keep(entry.location, LIMITS.location),
    startDate: keep(entry.startDate, LIMITS.date),
    endDate: keep(entry.endDate, LIMITS.date),
    details: keep(entry.details, LIMITS.details)
  })).filter((entry) => entry.degree || entry.institution);

  // A category is a label, not a claim, but it must still come from the resume; otherwise use "Skills".
  const skills = (ai.skills ?? []).map((group, index) => ({
    id: `skills-${index + 1}`,
    category: (group.category && source.includes(squash(group.category)) ? clip.text(group.category, LIMITS.skillCategory) : undefined) ?? "Skills",
    items: keepList(group.items, LIMITS.skillItem, LIMITS.skillItems)
  })).filter((group) => group.items.length > 0);

  const projects = (ai.projects ?? []).map((entry, index) => ({
    id: `project-${index + 1}`,
    name: keep(entry.name, LIMITS.short) ?? "",
    role: keep(entry.role, LIMITS.short),
    url: groundedUrl(entry.url),
    technologies: keepList(entry.technologies, LIMITS.skillItem, LIMITS.technologies),
    bullets: keepList(entry.bullets, LIMITS.bullet, LIMITS.bullets)
  })).filter((entry) => entry.name);

  const certifications = (ai.certifications ?? []).map((entry, index) => ({
    id: `cert-${index + 1}`,
    name: keep(entry.name, LIMITS.short) ?? "",
    issuer: keep(entry.issuer, LIMITS.short) ?? "",
    issueDate: keep(entry.issueDate, LIMITS.date)
  })).filter((entry) => entry.name);

  const awards = (ai.awards ?? []).map((entry, index) => ({
    id: `award-${index + 1}`,
    title: keep(entry.title, LIMITS.short) ?? "",
    issuer: keep(entry.issuer, LIMITS.short),
    date: keep(entry.date, LIMITS.date),
    description: keep(entry.description, LIMITS.awardDescription)
  })).filter((entry) => entry.title);

  const languages = (ai.languages ?? []).flatMap((entry, index) => {
    const language = keep(entry.language, LIMITS.language);
    if (!language) return [];
    // The level must also be written in the resume; otherwise the safest level is used.
    const level = keep(entry.proficiency, 80);
    const proficiency = PROFICIENCY.find(([, pattern]) => pattern.test(level ?? ""))?.[0] ?? "basic";
    return [{ id: `language-${index + 1}`, language, proficiency }];
  });

  return {
    sections: {
      contact,
      summary: keep(ai.summary, LIMITS.summary),
      experience: clip.list(experience, LIMITS.experienceEntries),
      education: clip.list(education, LIMITS.entries),
      skills: clip.list(skills, LIMITS.entries),
      projects: clip.list(projects, LIMITS.entries),
      certifications: clip.list(certifications, LIMITS.entries),
      awards: clip.list(awards, LIMITS.entries),
      languages: clip.list(languages, LIMITS.entries)
    },
    droppedValues,
    clipped: clip.clipped
  };
}

const LIST_SECTIONS = ["experience", "education", "skills", "projects", "certifications", "awards", "languages"] as const;

/**
 * Combines the rule-based draft with grounded AI sections. Each section uses the AI result when it
 * found anything, otherwise the rule-based one; contact fields the AI missed come from the rules.
 */
export function mergeImportDrafts(rules: ImportDraft, grounded: GroundedImport): ImportDraft & { aiSections: string[] } {
  const aiSections: string[] = [];
  const merged: ResumeContent = { ...rules.content };

  const aiContact = Object.fromEntries(Object.entries(grounded.sections.contact).filter(([, value]) => value !== undefined));
  if (Object.keys(aiContact).length) aiSections.push("contact");
  merged.contact = { ...rules.content.contact, ...aiContact, name: (aiContact.name as string | undefined) ?? rules.content.contact.name };

  if (grounded.sections.summary) {
    merged.summary = grounded.sections.summary;
    aiSections.push("summary");
  }
  for (const key of LIST_SECTIONS) {
    const aiEntries = grounded.sections[key];
    if (aiEntries.length) {
      (merged as Record<string, unknown>)[key] = aiEntries;
      aiSections.push(key);
    }
  }
  const content = normalizeResumeContent(merged);

  // Lines the rules could not place may now be covered by the AI's sections.
  const placedText = squash(JSON.stringify(content));
  const unplaced = rules.unplaced.filter((line) => !placedText.includes(squash(line)));

  const warnings = rules.warnings.filter((warning) => {
    if (warning.startsWith("dawn could not find your name")) return !content.contact.name;
    if (warning.startsWith("dawn found an Experience section")) return content.experience.length === 0;
    if (warning.startsWith("Some jobs have no dates")) return content.experience.some((entry) => !entry.startDate && !entry.current);
    if (warning.startsWith("Some languages had no level")) return !aiSections.includes("languages");
    if (warning.startsWith("dawn did not find section headings")) return unplaced.length > 0;
    return true;
  });
  if (aiSections.includes("languages") && content.languages.some((entry) => entry.proficiency === "basic")) {
    warnings.push("Some language levels could not be confirmed from your file, so they are set to Basic. Update them in the Builder.");
  }
  if (grounded.clipped && !warnings.some((warning) => warning.includes("shortened"))) {
    warnings.push("Some text was longer than the Builder allows and was shortened.");
  }
  if (grounded.droppedValues > 0) {
    warnings.push("dawn left out details the AI suggested that are not written in your file.");
  }

  return { content, unplaced, warnings, aiSections };
}
