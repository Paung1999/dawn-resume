import type { BuilderContent, BuilderEducationEntry, BuilderExperienceEntry, BuilderResumeIssue } from "@/lib/types";

export type StageKey = "heading" | "education" | "experience" | "skills" | "additional" | "summary" | "finalize";

export type FoundationStage = "heading" | "education" | "experience";

export const stages: Array<{ key: StageKey; label: string; description: string }> = [
  { key: "heading", label: "Heading", description: "How employers can reach you" },
  { key: "education", label: "Education", description: "Degrees and training" },
  { key: "experience", label: "Experience", description: "Your strongest work" },
  { key: "skills", label: "Skills", description: "Relevant capabilities" },
  { key: "additional", label: "Additional sections", description: "Projects, certifications, and awards" },
  { key: "summary", label: "Summary", description: "Your professional story" },
  { key: "finalize", label: "Finalize", description: "Design and review" }
];

export const foundationStages: FoundationStage[] = ["heading", "education", "experience"];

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

export function validateStage(stage: StageKey, content: BuilderContent) {
  if (stage === "heading") {
    const errors = [
      !isPopulated(content.contact.name) ? "Enter your full name." : undefined,
      emailError(content.contact.email, true),
      phoneError(content.contact.phone, true),
      !isPopulated(content.contact.headline) ? "Enter a professional headline." : undefined,
      !isPopulated(content.contact.country) && !isPopulated(content.contact.location) ? "Enter your country or region." : undefined,
      ...(content.contact.links ?? []).flatMap((link, index) => [
        !isPopulated(link.label) || !isPopulated(link.url) ? `Complete link ${index + 1}, or remove it.` : undefined,
        urlError(link.url)
      ])
    ];
    return errors.filter((error): error is string => Boolean(error));
  }

  if (stage === "education") return content.education.map(educationEntryError).filter((error): error is string => Boolean(error));
  if (stage === "experience") return content.experience.map(experienceEntryError).filter((error): error is string => Boolean(error));
  if (stage === "skills") return content.skills.map((group): string | undefined => {
    const hasCategory = isPopulated(group.category);
    const hasItems = group.items.some(isPopulated);
    return hasCategory && !hasItems ? "Add at least one skill to each named group." : undefined;
  }).filter((error): error is string => Boolean(error));
  if (stage === "additional") return [
    ...content.projects.flatMap((entry) => urlError(entry.url) ? [`${entry.name || "Project"}: ${urlError(entry.url)}`] : []),
    ...content.certifications.flatMap((entry) => urlError(entry.url) ? [`${entry.name || "Certification"}: ${urlError(entry.url)}`] : [])
  ];
  if (stage === "summary") return content.summary.trim().length >= 20 ? [] : ["Write a summary of at least 20 characters, or continue editing before moving on."];
  return [];
}

export function stageComplete(stage: StageKey, content: BuilderContent): boolean {
  if (validateStage(stage, content).length > 0) return false;
  switch (stage) {
    case "heading": return isPopulated(content.contact.name) && isPopulated(content.contact.email);
    case "education": return content.education.some((entry) => entryHasContent(entry));
    case "experience": return content.experience.some((entry) => entryHasContent(entry));
    case "skills": return content.skills.some((group) => group.items.some(isPopulated));
    case "additional": return true;
    case "summary": return content.summary.trim().length >= 20;
    case "finalize": return stages.slice(0, -1).every((item) => stageComplete(item.key, content));
  }
}

export function stageHasContent(stage: StageKey, content: BuilderContent) {
  if (stage === "heading") return Object.values(content.contact).some((value) => Array.isArray(value) ? value.length > 0 : isPopulated(String(value)));
  if (stage === "education") return content.education.some(entryHasContent);
  if (stage === "experience") return content.experience.some(entryHasContent);
  if (stage === "skills") return content.skills.some((group) => isPopulated(group.category) || group.items.some(isPopulated));
  if (stage === "additional") return content.projects.some(entryHasContent) || content.certifications.some(entryHasContent) || content.awards.some(entryHasContent);
  if (stage === "summary") return isPopulated(content.summary);
  return stage === "finalize" && stageComplete(stage, content);
}

export function completionPercent(content: BuilderContent) {
  const completed = stages.filter((stage) => stageComplete(stage.key, content)).length;
  return Math.round(completed / stages.length * 100);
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
  if (!entryId) return "builder-headline";
  const bulletMatch = /^bullets\[(\d+)\]$/.exec(field);
  if (bulletMatch) return `${entryId}-bullet-${bulletMatch[1]}`;
  const itemMatch = /^(items|technologies)\[(\d+)\]$/.exec(field);
  if (itemMatch) return `${entryId}-${itemMatch[1]}`;
  if (field === "startDate") return `${entryId}-start`;
  if (field === "endDate") return `${entryId}-end`;
  if (field === "employmentType") return `${entryId}-type`;
  return `${entryId}-${field}`;
}

export function fallbackIssueTarget(issue: BuilderResumeIssue) {
  if (issue.location.step === "skills") {
    return document.querySelector<HTMLElement>("textarea[id$='-items'], input[id$='-category']")
      ?? document.getElementById("builder-add-skill-group");
  }
  if (issue.location.step === "education") return document.querySelector<HTMLElement>("input[id$='-degree']");
  if (issue.location.step === "experience") return document.querySelector<HTMLElement>("input[id$='-title']")
    ?? Array.from(document.querySelectorAll<HTMLElement>("button")).find((button) => button.textContent?.includes("Add more experience"));
  if (issue.location.step === "additional") return document.querySelector<HTMLElement>("#additional-sections-stage button");
  if (issue.location.step === "summary") return document.getElementById("builder-summary");
  return document.getElementById("builder-headline");
}

export function moveItem<T>(items: T[], index: number, direction: -1 | 1) {
  const target = index + direction;
  if (target < 0 || target >= items.length) return items;
  const copy = [...items];
  [copy[index], copy[target]] = [copy[target], copy[index]];
  return copy;
}
