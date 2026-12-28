import type { BuilderContent, BuilderEducationEntry, BuilderExperienceEntry, BuilderResumeIssue } from "@/lib/types";

export type StageKey = "heading" | "education" | "experience" | "skills" | "additional" | "summary" | "finalize";

/** The steps in order. The last one keeps its old key, "finalize", because it is in the page address. */
export const stages: Array<{ key: StageKey; label: string }> = [
  { key: "heading", label: "Heading" },
  { key: "education", label: "Education" },
  { key: "experience", label: "Experience" },
  { key: "skills", label: "Skills" },
  { key: "additional", label: "More sections" },
  { key: "summary", label: "Summary" },
  { key: "finalize", label: "Finish" }
];

export function makeId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function validStage(value: string | undefined): StageKey {
  return stages.some((stage) => stage.key === value) ? value as StageKey : "heading";
}

export function isPopulated(value: string | undefined) {
  return Boolean(value?.trim());
}

export function bulletNeedsDetails(value: string) {
  return /\[[^\]]*\]|\{[^}]*\}|\bXX\s*%|\bTBD\b|\blorem\b/i.test(value);
}

export function entryHasContent(entry: object) {
  return Object.entries(entry).some(([key, value]) => {
    if (key === "id" || typeof value === "boolean") return false;
    return Array.isArray(value) ? value.some((item) => typeof item === "string" && isPopulated(item)) : typeof value === "string" && isPopulated(value);
  });
}

export function emailError(value: string | undefined, required = false) {
  if (!isPopulated(value)) return required ? "Email address is required." : undefined;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value!.trim()) ? undefined : "Enter a valid email address.";
}

export function phoneError(value: string | undefined, required = false) {
  if (!isPopulated(value)) return required ? "Phone number is required." : undefined;
  return /^[+()\d\s.-]{7,60}$/.test(value!.trim()) ? undefined : "Enter a valid phone number.";
}

export function urlError(value: string | undefined, required = false) {
  if (!isPopulated(value)) return required ? "URL is required." : undefined;
  try {
    const url = new URL(value!.trim());
    return url.protocol === "http:" || url.protocol === "https:" ? undefined : "Use an http:// or https:// URL.";
  } catch {
    return "Enter a valid URL, including https://.";
  }
}

export function educationEntryError(entry: BuilderEducationEntry): string | undefined {
  if (!entryHasContent(entry)) return undefined;
  if (!isPopulated(entry.degree)) return "Add a degree or qualification.";
  if (!isPopulated(entry.institution)) return "Add the institution.";
  return undefined;
}

export function experienceEntryError(entry: BuilderExperienceEntry): string | undefined {
  if (!entryHasContent(entry)) return undefined;
  if (!isPopulated(entry.title)) return "Add the job title.";
  if (!isPopulated(entry.employer)) return "Add the employer.";
  return undefined;
}

/** The entry details sent with an AI bullet request: what the role is, and the bullets it already has. */
export function experienceSuggestionRequest(entry: BuilderExperienceEntry) {
  const bullets = (entry.bullets ?? []).map((bullet) => bullet.trim()).filter(Boolean);
  return {
    jobTitle: entry.title?.trim() || undefined,
    employer: entry.employer?.trim() || undefined,
    employmentType: entry.employmentType?.trim() || undefined,
    current: entry.current || undefined,
    bullets: bullets.length ? bullets : undefined
  };
}

/** What still needs fixing on a step, with the field each one is about. */
export function stepIssues(stage: StageKey, content: BuilderContent): BuilderResumeIssue[] {
  if (stage === "finalize") return [];
  const issues: BuilderResumeIssue[] = [];
  const add = (field: string, message: string | undefined, entryId?: string) => {
    if (message) issues.push({ id: `step-${stage}-${entryId ?? ""}-${field}`, severity: "error", rule: "incomplete", message, location: { step: stage, field, entryId } });
  };

  if (stage === "heading") {
    const { contact } = content;
    add("contact.name", isPopulated(contact.name) ? undefined : "Enter your full name.");
    add("contact.email", emailError(contact.email, true));
    add("contact.phone", phoneError(contact.phone, true));
    add("contact.headline", isPopulated(contact.headline) ? undefined : "Enter a professional headline.");
    add("contact.country", isPopulated(contact.country) || isPopulated(contact.location) ? undefined : "Enter your country or region.");
    (contact.links ?? []).forEach((link, index) => {
      const missing = !isPopulated(link.label) ? "label" : !isPopulated(link.url) ? "url" : undefined;
      add(`links[${index}].${missing ?? "url"}`, missing ? `Complete link ${index + 1}, or remove it.` : undefined);
      add(`links[${index}].url`, urlError(link.url));
    });
  }
  if (stage === "education") content.education.forEach((entry) => add(isPopulated(entry.degree) ? "institution" : "degree", educationEntryError(entry), entry.id));
  if (stage === "experience") content.experience.forEach((entry) => add(isPopulated(entry.title) ? "employer" : "title", experienceEntryError(entry), entry.id));
  if (stage === "skills") content.skills.forEach((group) => add("items[0]", isPopulated(group.category) && !group.items.some(isPopulated) ? "Add at least one skill to each named group." : undefined, group.id));
  if (stage === "additional") {
    for (const entry of content.projects) add("url", urlError(entry.url) && `${entry.name || "Project"}: ${urlError(entry.url)}`, entry.id);
    for (const entry of content.certifications) add("url", urlError(entry.url) && `${entry.name || "Certification"}: ${urlError(entry.url)}`, entry.id);
  }
  if (stage === "summary") add("summary", content.summary.trim().length >= 20 ? undefined : "Write a summary of at least 20 characters.");
  return issues;
}

export function validateStage(stage: StageKey, content: BuilderContent) {
  return stepIssues(stage, content).map((issue) => issue.message);
}

export function stageHasContent(stage: StageKey, content: BuilderContent) {
  if (stage === "heading") return Object.values(content.contact).some((value) => Array.isArray(value) ? value.length > 0 : isPopulated(value));
  if (stage === "education") return content.education.some(entryHasContent);
  if (stage === "experience") return content.experience.some(entryHasContent);
  // Group names alone don't count: a resume started from an example has them before anything is written.
  if (stage === "skills") return content.skills.some((group) => group.items.some(isPopulated));
  if (stage === "additional") return content.projects.some(entryHasContent) || content.certifications.some(entryHasContent) || content.awards.some(entryHasContent);
  if (stage === "summary") return isPopulated(content.summary);
  return false;
}

/** What to fix on a step the user has started. Steps with nothing in them are not flagged. */
export function startedStepIssues(stage: StageKey, content: BuilderContent) {
  return stageHasContent(stage, content) ? stepIssues(stage, content) : [];
}

export function fixCount(stage: StageKey, content: BuilderContent) {
  return startedStepIssues(stage, content).length;
}

export function issueTargetId(issue: BuilderResumeIssue) {
  const { field, entryId } = issue.location;
  if (field === "summary") return "builder-summary";
  if (field.startsWith("contact.")) {
    const contactField = field.slice("contact.".length);
    return ({ name: "builder-name-field", headline: "builder-headline", country: "builder-country", location: "builder-country", city: "builder-city", postcode: "builder-postcode", phone: "builder-phone", email: "builder-email" } as Record<string, string>)[contactField] ?? "builder-headline";
  }
  const linkMatch = /^links\[(\d+)\]\.(label|url)$/.exec(field);
  if (linkMatch) return `builder-link-${linkMatch[2]}-${linkMatch[1]}`;
  if (!entryId) return ({ education: "builder-add-education", experience: "builder-add-experience", skills: "builder-add-skill-group" } as Record<string, string>)[issue.location.step] ?? "builder-headline";
  const bulletMatch = /^bullets\[(\d+)\]$/.exec(field);
  if (bulletMatch) return `${entryId}-bullet-${bulletMatch[1]}`;
  const itemMatch = /^(items|technologies)\[(\d+)\]$/.exec(field);
  if (itemMatch) return `${entryId}-${itemMatch[1]}`;
  if (field === "startDate") return `${entryId}-start`;
  if (field === "endDate") return `${entryId}-end`;
  if (field === "employmentType") return `${entryId}-type`;
  return `${entryId}-${field}`;
}

export function moveItem<T>(items: T[], index: number, direction: -1 | 1) {
  const target = index + direction;
  if (target < 0 || target >= items.length) return items;
  const copy = [...items];
  [copy[index], copy[target]] = [copy[target], copy[index]];
  return copy;
}
