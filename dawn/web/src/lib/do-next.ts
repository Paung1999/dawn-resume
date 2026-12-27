import { dateOnly, formatDateOnly, localToday, needsFollowUp, CLOSED_STAGES, stageLabel } from "@/lib/applications";
import type { Analysis, JobDescription } from "@/lib/types";

export type NextStep = { id: "follow-up" | "apply" | "gap"; title: string; detail: string; to: string; action: string };

/** The score scoreLabel() calls a strong match. */
const STRONG_MATCH = 80;

type KeywordImportance = { term: string; importance: string; matched: boolean; isSkill?: boolean };

/**
 * The first required skill a finished check could not find in the resume. Other required terms can be everyday words
 * ("improve", "basic"), so they are left out. Checks made before isSkill was saved suggest nothing.
 */
export function missingRequiredSkill(analysis: Analysis): string | undefined {
  const keywords = analysis.aiMetadataJson?.keywordImportance;
  if (!Array.isArray(keywords)) return undefined;
  // The AI review can recognize a keyword the rules missed, so its matches count too.
  const matched = new Set((analysis.matchedKeywordsJson ?? []).map((term) => term.toLowerCase()));
  return (keywords as KeywordImportance[])
    .find((keyword) => keyword.isSkill && keyword.importance === "required" && !keyword.matched && !matched.has(keyword.term.toLowerCase()))?.term;
}

/** What to suggest at the top of Overview, most urgent first: at most one follow-up, one job to apply to, and one gap to close. */
export function nextSteps(jobs: JobDescription[], analyses: Analysis[], today = localToday()): NextStep[] {
  const steps: NextStep[] = [];

  const due = jobs
    .filter((job) => needsFollowUp(job, today))
    .sort((left, right) => (left.followUpAt ?? "").localeCompare(right.followUpAt ?? ""))[0];
  if (due?.followUpAt) {
    const when = dateOnly(due.followUpAt) === today ? "for today" : `for ${formatDateOnly(due.followUpAt)}`;
    steps.push({
      id: "follow-up",
      title: `Follow up with ${due.company || `the ${due.title} team`}`,
      detail: `You set this reminder ${when}. Stage: ${stageLabel(due.applicationStatus)}.`,
      to: `/app/jobs?job=${encodeURIComponent(due.id)}`,
      action: "Open application"
    });
  }

  const best = jobs
    .filter((job) => job.applicationStatus === "SAVED" && job.id !== due?.id && (job.bestCheck?.score ?? 0) >= STRONG_MATCH)
    .sort((left, right) => right.bestCheck!.score - left.bestCheck!.score)[0];
  if (best) {
    steps.push({
      id: "apply",
      title: `Apply to ${best.company || best.title}`,
      detail: `${best.title} is your best saved match, at ${best.bestCheck!.score}.`,
      to: `/app/jobs?job=${encodeURIComponent(best.id)}`,
      action: "Open job"
    });
  }

  const closed = new Set(jobs.filter((job) => CLOSED_STAGES.includes(job.applicationStatus)).map((job) => job.id));
  // The list is newest first.
  const latest = analyses.find((analysis) => analysis.status === "COMPLETED" && !closed.has(analysis.jobDescriptionId));
  const gap = latest && missingRequiredSkill(latest);
  if (latest && gap) {
    steps.push({
      id: "gap",
      title: `“${gap}” is missing from your resume`,
      detail: `${latest.jobDescription?.title ?? "Your last checked job"} asks for it. Add it only if you have used it.`,
      to: `/app/analyses/${latest.id}`,
      action: "See the report"
    });
  }
  return steps;
}
