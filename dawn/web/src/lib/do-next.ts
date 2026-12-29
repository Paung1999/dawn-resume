import { dateOnly, followUpState, formatDateOnly, localToday, needsFollowUp, CLOSED_STAGES, stageLabel } from "@/lib/applications";
import type { Analysis, JobDescription } from "@/lib/types";

export type NextStep = { id: "follow-up" | "apply" | "gap" | "offer" | "resume" | "check" | "improve" | "date" | "job"; title: string; detail: string; to: string; action: string };

/** The score scoreLabel() calls a strong match. */
const STRONG_MATCH = 80;
/** Below this, scoreLabel() says the match needs work. */
const WORTH_APPLYING = 60;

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

const openJob = (job: JobDescription) => `/app/jobs?job=${encodeURIComponent(job.id)}`;

/** Says how good the best saved match is. The job is named only when the step's title names the company instead. */
const bestMatch = (job: JobDescription) => `${job.company ? job.title : "It"} is your best saved match, at ${job.bestCheck!.score} out of 100.`;

function applyStep(job: JobDescription): NextStep {
  return { id: "apply", title: job.company ? `Apply to ${job.company}` : `Apply for ${job.title}`, detail: bestMatch(job), to: openJob(job), action: "Open job" };
}

/** What can't wait, for the top of Overview, most urgent first: at most one follow-up, one job to apply to, and one gap to close. */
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
  if (best) steps.push(applyStep(best));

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

/**
 * The one step to suggest when nothing is urgent, so Overview always has one. It follows the order of a job hunt:
 * a resume, a job, a check, applying, a follow-up date, and then the next job.
 */
export function usualNextStep(jobs: JobDescription[], analyses: Analysis[], hasResume: boolean, today = localToday()): NextStep {
  const newestFirst = [...jobs].sort((left, right) => right.statusChangedAt.localeCompare(left.statusChangedAt));
  const nameOf = (job: JobDescription) => job.company || job.title;

  const offer = newestFirst.find((job) => job.applicationStatus === "OFFER" && !job.followUpAt);
  if (offer) return { id: "offer", title: offer.company ? `Reply to the offer from ${offer.company}` : `Reply to the offer for ${offer.title}`, detail: "Set a follow-up date if you need time to decide, and dawn reminds you here.", to: openJob(offer), action: "Open application" };

  if (!hasResume) return { id: "resume", title: "Make your first resume", detail: "Start from a template, or upload the resume you have.", to: "/app/resumes/new", action: "Get started" };
  if (!jobs.length) return { id: "check", title: "Check your resume against a job", detail: "Paste a job description to see what your resume proves and what is missing.", to: "/app/check", action: "Start a check" };

  const saved = newestFirst.filter((job) => job.applicationStatus === "SAVED");
  // The list of checks can be newer than the list of jobs, so a job without a best check may still have been checked.
  const unchecked = saved.find((job) => !job.bestCheck
    && !analyses.some((analysis) => analysis.jobDescriptionId === job.id && ["QUEUED", "PROCESSING", "COMPLETED"].includes(analysis.status)));
  if (unchecked) return { id: "check", title: `Check your match for ${nameOf(unchecked)}`, detail: `${unchecked.company ? `You saved ${unchecked.title}. ` : ""}See how your resume fits before you apply.`, to: `/app/check?jobId=${encodeURIComponent(unchecked.id)}`, action: "Check your match" };

  const best = saved.filter((job) => job.bestCheck).sort((left, right) => right.bestCheck!.score - left.bestCheck!.score)[0];
  if (best) {
    return best.bestCheck!.score < WORTH_APPLYING
      ? { id: "improve", title: `Improve your match for ${nameOf(best)}`, detail: `${bestMatch(best)} The report shows what to fix first.`, to: `/app/analyses/${best.bestCheck!.analysisId}`, action: "See the report" }
      : applyStep(best);
  }

  const undated = newestFirst.find((job) => ["APPLIED", "INTERVIEW"].includes(job.applicationStatus) && !job.followUpAt);
  if (undated) return { id: "date", title: `Set a follow-up date for ${nameOf(undated)}`, detail: `Stage: ${stageLabel(undated.applicationStatus)}. dawn reminds you here when the day comes.`, to: openJob(undated), action: "Open application" };

  const nextDate = jobs.filter((job) => followUpState(job, today) === "upcoming").map((job) => job.followUpAt!).sort()[0];
  const closed = jobs.every((job) => CLOSED_STAGES.includes(job.applicationStatus));
  return {
    id: "job",
    title: "Save your next job",
    detail: nextDate ? `Your next follow-up is on ${formatDateOnly(nextDate)}. Until then, add another job you like.`
      : closed ? "Your applications so far are closed. Add another job you like." : "Nothing is waiting for you. Add another job you like.",
    to: "/app/jobs?new",
    action: "Add a job"
  };
}
