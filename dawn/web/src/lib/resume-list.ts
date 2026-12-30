import { getTemplateDef } from "@/lib/template-registry";
import type { ResumeSummary } from "@/lib/types";

export type ResumeSort = "newest" | "oldest" | "name";
export const RESUME_SORTS: Array<{ value: ResumeSort; label: string }> = [
  { value: "newest", label: "Newest edits first" },
  { value: "oldest", label: "Oldest edits first" },
  { value: "name", label: "Name, A to Z" }
];

/** The template's name as the list shows it. */
export const templateName = (resume: ResumeSummary) => resume.templateKey ? getTemplateDef(resume.templateKey).name : "";

/** Without capitals and accents, so "resume" finds "Résumé". */
const plain = (text: string) => text.normalize("NFD").replace(/\p{Mn}/gu, "").toLowerCase();

/** Resumes with every word of the search in their name or template, in order. */
export function findResumes(resumes: ResumeSummary[], search: string, sort: ResumeSort) {
  const words = plain(search).split(/\s+/).filter(Boolean);
  const found = resumes.filter((resume) => {
    const text = plain(`${resume.name} ${templateName(resume)}`);
    return words.every((word) => text.includes(word));
  });
  return found.sort((left, right) => {
    // Numbers in names count as numbers, so "Resume 2" comes before "Resume 10".
    const byName = left.name.localeCompare(right.name, undefined, { numeric: true, sensitivity: "base" });
    const byDate = right.updatedAt.localeCompare(left.updatedAt);
    if (sort === "name") return byName || byDate;
    return (sort === "newest" ? byDate : -byDate) || byName;
  });
}
