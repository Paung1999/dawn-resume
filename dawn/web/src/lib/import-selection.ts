import type { BuilderContent } from "@/lib/types";

type ListSection = "experience" | "education" | "skills" | "projects" | "certifications" | "awards" | "languages";

/**
 * Builds the content to save from an import review, leaving out the sections and entries the user
 * unticked. Keys in `excluded` are a section ("experience") or one entry ("experience:exp-1").
 * Contact details are always kept.
 */
export function selectedContent(draft: BuilderContent, excluded: Set<string>): BuilderContent {
  const keep = <T extends { id: string }>(section: ListSection, entries: T[]) =>
    excluded.has(section) ? [] : entries.filter((entry) => !excluded.has(`${section}:${entry.id}`));
  return {
    ...draft,
    summary: excluded.has("summary") ? "" : draft.summary,
    experience: keep("experience", draft.experience),
    education: keep("education", draft.education),
    skills: keep("skills", draft.skills),
    projects: keep("projects", draft.projects),
    certifications: keep("certifications", draft.certifications),
    awards: keep("awards", draft.awards),
    languages: keep("languages", draft.languages)
  };
}
