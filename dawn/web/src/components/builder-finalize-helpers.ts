import type { BuilderContent, BuilderResumeIssue, ResumeCheckFinding } from "@/lib/types";

export const issueStepTitles: Record<BuilderResumeIssue["location"]["step"], string> = {
  heading: "Heading",
  education: "Education",
  experience: "Experience",
  skills: "Skills",
  additional: "Additional sections",
  summary: "Summary"
};

export function resumeHealthRecommendationIssue(finding: ResumeCheckFinding, content: BuilderContent): BuilderResumeIssue {
  const text = `${finding.section} ${finding.title} ${finding.suggestedAction}`.toLowerCase();
  if (text.includes("summary")) {
    return { id: `health-${finding.id}`, severity: "warning", rule: "resume-health-recommendation", message: finding.suggestedAction, location: { step: "summary", field: "summary" } };
  }
  if (/contact|email|phone/.test(text)) {
    const title = finding.title.toLowerCase();
    const field = title.includes("phone") ? "contact.phone" : "contact.email";
    return { id: `health-${finding.id}`, severity: "warning", rule: "resume-health-recommendation", message: finding.suggestedAction, location: { step: "heading", field } };
  }
  if (text.includes("skill")) {
    const group = content.skills[0];
    return { id: `health-${finding.id}`, severity: "warning", rule: "resume-health-recommendation", message: finding.suggestedAction, location: { step: "skills", ...(group ? { entryId: group.id } : {}), field: "items[0]" } };
  }
  if (/project|certification|award/.test(text)) {
    if (text.includes("certification")) {
      const entry = content.certifications[0];
      return { id: `health-${finding.id}`, severity: "warning", rule: "resume-health-recommendation", message: finding.suggestedAction, location: { step: "additional", ...(entry ? { entryId: entry.id } : {}), field: "name" } };
    }
    if (text.includes("award")) {
      const entry = content.awards[0];
      return { id: `health-${finding.id}`, severity: "warning", rule: "resume-health-recommendation", message: finding.suggestedAction, location: { step: "additional", ...(entry ? { entryId: entry.id } : {}), field: "title" } };
    }
    const entry = content.projects[0];
    return { id: `health-${finding.id}`, severity: "warning", rule: "resume-health-recommendation", message: finding.suggestedAction, location: { step: "additional", ...(entry ? { entryId: entry.id } : {}), field: "bullets[0]" } };
  }
  const entry = content.experience[0];
  return { id: `health-${finding.id}`, severity: "warning", rule: "resume-health-recommendation", message: finding.suggestedAction, location: { step: "experience", ...(entry ? { entryId: entry.id } : {}), field: "bullets[0]" } };
}
