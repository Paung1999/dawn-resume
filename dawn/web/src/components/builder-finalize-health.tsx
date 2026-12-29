import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
import { TextButton } from "@/components/builder-stage-layout";
import { OutOf100 } from "@/components/out-of";
import type { BuilderContent, BuilderResumeHealth, BuilderResumeIssue } from "@/lib/types";
import { REPORT_SECTIONS } from "@/lib/resume-report";
import { resumeHealthRecommendationIssue, stepTitle } from "@/components/builder-finalize-helpers";

const SEVERITY_ORDER = { high: 0, medium: 1, low: 2 };

type BuilderFinalizeHealthProps = {
  resumeId: string;
  content: BuilderContent;
  health?: BuilderResumeHealth;
  healthStale: boolean;
  healthLoading: boolean;
  onSaveNow: () => Promise<unknown>;
  onFocusIssue: (issue: BuilderResumeIssue) => void;
};

export function BuilderFinalizeHealth({ resumeId, content, health, healthStale, healthLoading, onSaveNow, onFocusIssue }: BuilderFinalizeHealthProps) {
  const queryClient = useQueryClient();
  const [healthReviewLoading, setHealthReviewLoading] = useState(false);
  const [healthReviewError, setHealthReviewError] = useState<string | null>(null);

  const runHealthReview = async () => {
    if (healthReviewLoading) return;
    setHealthReviewError(null);
    setHealthReviewLoading(true);
    try {
      await onSaveNow();
      await queryClient.cancelQueries({ queryKey: ["builder-resume-health", resumeId] });
      const result = await api.checkBuilderResumeHealth(resumeId);
      queryClient.setQueryData(["builder-resume-health", resumeId], result);
    } catch (error) {
      setHealthReviewError(error instanceof ApiError ? error.message : "Could not check resume health. Try again.");
    } finally {
      setHealthReviewLoading(false);
    }
  };

  const [first, ...others] = [...(health?.recommendations ?? [])].sort((left, right) => SEVERITY_ORDER[left.severity] - SEVERITY_ORDER[right.severity]).slice(0, 3);
  const lensScores = [health?.documentSynopsis, health?.dataIdentification, health?.lexicalAnalysis, health?.semanticAnalysis].map((section) => section?.score);
  const goTo = (finding: NonNullable<typeof first>) => {
    const issue = resumeHealthRecommendationIssue(finding, content);
    return <TextButton onClick={() => onFocusIssue(issue)}>Go to {stepTitle(issue.location.step)}</TextButton>;
  };
  const aiStatus = healthStale ? "You've changed the resume since the AI review."
    : health?.reviewState === "current" ? "Includes an AI review."
      : health?.reviewState === "unavailable" ? "The AI review wasn't available, so this comes from dawn's rules only."
        : "From dawn's rules. An AI review looks at the writing too.";

  return (
    <>
      <h2 className="text-lg font-semibold">Health {health ? <>{health.overallScore}<OutOf100 className="text-base" /></> : healthLoading ? "" : "not available"}</h2>
      {health && (
        <>
          {first ? <><p className="mt-1 break-words"><span className="text-muted-foreground">Biggest gain: {first.title.replace(/\.$/, "")}.</span> {first.suggestedAction}</p>{goTo(first)}</> : <p className="mt-1 text-muted-foreground">Nothing to improve.</p>}
          <details className="group">
            <summary className="flex min-h-11 cursor-pointer items-center rounded font-semibold text-brand underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">See the scores</summary>
            <ul className="mb-3 border-t border-foreground">
              {REPORT_SECTIONS.map(({ title }, index) => <li key={title} className="flex justify-between gap-4 border-b border-border py-2.5"><span>{title}</span><span className="font-semibold tabular-nums">{lensScores[index] ?? "—"}{lensScores[index] !== undefined && <OutOf100 />}</span></li>)}
            </ul>
            {others.map((finding) => <div key={finding.id} className="border-b border-border pt-2.5"><p className="break-words"><span className="font-semibold">{finding.title}.</span> {finding.suggestedAction}</p>{goTo(finding)}</div>)}
          </details>
          <p className="mt-2 text-muted-foreground" role="status">{aiStatus}</p>
          {health.aiReviewUnavailable && health.aiErrorMessage && <p className="mt-1 text-warning">{health.aiErrorMessage}</p>}
        </>
      )}
      {healthReviewError && <p className="mt-1 text-danger" role="alert">{healthReviewError}</p>}
      <TextButton disabled={healthReviewLoading || healthLoading} onClick={() => void runHealthReview()}>{healthReviewLoading ? "Reviewing..." : healthReviewError || health?.reviewState === "unavailable" ? "Try the AI review again" : healthStale ? "Update the AI review" : health?.reviewState === "current" ? "Run the AI review again" : "Run an AI review"}</TextButton>
    </>
  );
}
