import type { Analysis } from "@/lib/types";

type BreakdownKey = keyof NonNullable<Analysis["scoreBreakdownJson"]>;

export const BREAKDOWN_LABELS: Array<[BreakdownKey, string]> = [
  ["keywordAlignment", "Keyword alignment"],
  ["skillsEvidence", "Skills evidence"],
  ["achievementsClarity", "Achievements and clarity"],
  ["structureReadability", "Structure and readability"],
  ["jobCoverage", "Job coverage"]
];

type CheckScores = Pick<Analysis, "overallScore" | "scoreBreakdownJson" | "matchedKeywordsJson" | "missingKeywordsJson">;

/**
 * What changed between two checks against the same job: the overall score, each sub-score that moved,
 * keywords matched now but not before (ignoring case), and how many keywords are still missing.
 */
export function compareChecks(current: CheckScores, previous?: CheckScores) {
  const stillMissing = current.missingKeywordsJson?.length ?? 0;
  if (!previous) return { scoreChange: null, breakdownChanges: [], newlyMatched: [], stillMissing };

  const previousMatched = new Set((previous.matchedKeywordsJson ?? []).map((term) => term.toLowerCase()));
  const newlyMatched = (current.matchedKeywordsJson ?? []).filter((term) => !previousMatched.has(term.toLowerCase()));
  const breakdownChanges = current.scoreBreakdownJson && previous.scoreBreakdownJson
    ? BREAKDOWN_LABELS
        .map(([key, label]) => ({ label, change: (current.scoreBreakdownJson![key] ?? 0) - (previous.scoreBreakdownJson![key] ?? 0) }))
        .filter((item) => item.change !== 0)
    : [];
  return { scoreChange: (current.overallScore ?? 0) - (previous.overallScore ?? 0), breakdownChanges, newlyMatched, stillMissing };
}
