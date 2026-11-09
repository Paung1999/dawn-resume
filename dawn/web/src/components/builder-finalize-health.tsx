import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Sparkles } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { BuilderContent, BuilderResumeHealth, BuilderResumeIssue } from "@/lib/types";
import { cn } from "@/lib/utils";
import { issueStepTitles, resumeHealthRecommendationIssue } from "@/components/builder-finalize-helpers";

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

  const healthLenses = [
    { key: "documentSynopsis", label: "ATS Compatibility", section: health?.documentSynopsis },
    { key: "dataIdentification", label: "Resume Completeness", section: health?.dataIdentification },
    { key: "lexicalAnalysis", label: "Writing Quality", section: health?.lexicalAnalysis },
    { key: "semanticAnalysis", label: "Career Impact", section: health?.semanticAnalysis }
  ];
  const recommendationOrder = { high: 0, medium: 1, low: 2 };
  const topHealthRecommendations = [...(health?.recommendations ?? [])]
    .sort((left, right) => recommendationOrder[left.severity] - recommendationOrder[right.severity])
    .slice(0, 3);

  return (
    <Card className="mb-6 border-teal-200 bg-gradient-to-br from-teal-50/70 to-white">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><CardTitle className="text-base">Resume health</CardTitle><CardDescription className="mt-1">Advisory score from the same Resume Checker signals. It never blocks export.</CardDescription></div>
          <div className="flex items-center gap-3">
            <div className="text-right"><p className="text-2xl font-semibold tracking-tight text-slate-950">{health?.overallScore ?? "—"}<span className="ml-1 text-xs font-normal text-slate-500">/ 100</span></p><Badge className="border-teal-200 bg-teal-50 text-teal-900">Grade {health?.grade ?? "—"}</Badge></div>
            <Button type="button" onClick={() => void runHealthReview()} disabled={healthReviewLoading || healthLoading}>
              {healthReviewLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {healthReviewLoading ? "Reviewing..." : healthReviewError || health?.reviewState === "unavailable" ? "Retry AI review" : "Check my resume"}
            </Button>
          </div>
        </div>
        <p className={cn("text-xs", healthStale ? "text-amber-800" : health?.reviewState === "current" ? "text-teal-800" : "text-slate-500")} role="status">
          {healthStale ? "Stale · resume content changed since the last AI review." : health?.reviewState === "current" ? "AI review is current for this resume." : health?.reviewState === "unavailable" ? "AI review unavailable. The deterministic score is shown; retry when ready." : healthLoading ? "Loading deterministic resume signals…" : "Not checked yet · the score below uses deterministic resume signals."}
        </p>
        {healthReviewError && <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">{healthReviewError}</p>}
        {health?.aiReviewUnavailable && health.aiErrorMessage && <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="alert">{health.aiErrorMessage}</p>}
      </CardHeader>
      {health && <CardContent className="grid gap-6 pt-0 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-3" aria-label="Resume health lens scores">
          {healthLenses.map(({ key, label, section }) => {
            const score = section?.score ?? 0;
            return <div key={key}><div className="mb-1.5 flex justify-between gap-3 text-sm"><span className="text-slate-700">{label}</span><span className="font-semibold text-slate-900">{score}</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-teal-600 transition-[width]" style={{ width: `${Math.max(0, Math.min(100, score))}%` }} /></div></div>;
          })}
        </div>
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Top recommendations</h3>
          {topHealthRecommendations.length ? <ul className="mt-2 space-y-2">{topHealthRecommendations.map((finding) => {
            const issue = resumeHealthRecommendationIssue(finding, content);
            return <li key={finding.id}><button type="button" onClick={() => onFocusIssue(issue)} className="w-full rounded-lg border border-slate-200 bg-white p-3 text-left hover:border-teal-400 hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"><span className="block text-sm font-medium text-slate-900">{finding.title}</span><span className="mt-1 block text-xs leading-5 text-slate-600">{finding.suggestedAction}</span><span className="mt-1.5 block text-xs font-medium text-teal-800">Go to {issueStepTitles[issue.location.step].toLowerCase()} field</span></button></li>;
          })}</ul> : <p className="mt-2 text-sm text-slate-600">No recommendations returned yet. Run the review after adding your resume details.</p>}
        </div>
      </CardContent>}
    </Card>
  );
}
