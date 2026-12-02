import { useQuery } from "@tanstack/react-query";
import { usePageTitle } from "@/lib/use-page-title";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, Check, CircleDashed, Lightbulb, PenLine, Radar, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { cn, scoreLabel } from "@/lib/utils";
import { SCORE_BAR_FILL_CLASS, SCORE_BAR_TRACK_CLASS, scoreBarColor } from "@/lib/score-bars";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Analysis } from "@/lib/types";
import { BREAKDOWN_LABELS as breakdownLabels, JobProgressCard } from "@/components/job-progress-card";

type KeywordImportance = { term: string; importance: "required" | "general" | "preferred"; matched: boolean };

/** Reads the keyword importance saved by scoring v2. Older analyses have none. */
function keywordImportanceOf(metadata: Analysis["aiMetadataJson"]): KeywordImportance[] {
  const value = metadata?.keywordImportance;
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is KeywordImportance =>
    typeof item === "object" && item !== null &&
    typeof item.term === "string" && typeof item.matched === "boolean" &&
    (item.importance === "required" || item.importance === "general" || item.importance === "preferred")
  );
}

/** How the check was scored. Older analyses saved no source; they were scored with AI. */
function scoringSourceOf(metadata: Analysis["aiMetadataJson"]) {
  const value = metadata?.aiSource;
  return value === "deterministic" || value === "deterministic-fallback" ? value : "provider";
}

/**
 * Missing keywords with the ones the job lists as required first. Required terms come from
 * dawn's own keyword reading; a term the AI reported as matched is never shown as missing.
 */
function orderMissingKeywords(data: Analysis) {
  const matched = new Set((data.matchedKeywordsJson ?? []).map((keyword) => keyword.toLowerCase()));
  const required = keywordImportanceOf(data.aiMetadataJson)
    .filter((keyword) => keyword.importance === "required" && !keyword.matched && !matched.has(keyword.term.toLowerCase()))
    .map((keyword) => keyword.term);
  const requiredSet = new Set(required.map((keyword) => keyword.toLowerCase()));
  const other = (data.missingKeywordsJson ?? []).filter((keyword) => !requiredSet.has(keyword.toLowerCase()));
  return { required, other };
}

export function AnalysisReportPage() {
  usePageTitle("ATS check report");
  const { analysisId } = useParams();
  const analysis = useQuery({
    queryKey: ["analysis", analysisId],
    queryFn: () => api.getAnalysis(analysisId!),
    enabled: Boolean(analysisId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "QUEUED" || status === "PROCESSING" ? 1500 : false;
    }
  });

  if (analysis.isLoading) return <div className="py-20 text-center text-sm text-muted-foreground">Loading your analysis...</div>;
  if (analysis.isError || !analysis.data) return <div className="py-20 text-center"><AlertTriangle className="mx-auto h-7 w-7 text-danger" /><p className="mt-3 font-medium">This analysis could not be loaded.</p><Link to="/app/analyses" className={cn(buttonVariants({ variant: "outline" }), "mt-4")}>Back to history</Link></div>;

  const data = analysis.data;
  const breakdown = data.scoreBreakdownJson;
  const missing = orderMissingKeywords(data);
  const scoringSource = scoringSourceOf(data.aiMetadataJson);
  const isRunning = data.status === "QUEUED" || data.status === "PROCESSING";

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div><Link to="/app/analyses" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Analysis history</Link><p className="eyebrow mt-6">Your match report</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">{isRunning ? "Your AI analysis is running" : data.status === "FAILED" ? "Analysis needs attention" : "Resume analysis complete"}</h1><p className="mt-2 text-muted-foreground">{isRunning ? "We are comparing your resume with the role. This usually takes a few seconds." : "A focused set of signals and recommendations for your next revision."}</p></div>
        <Badge className={data.status === "COMPLETED" ? "w-fit border-brand-border bg-accent px-3 py-1.5 text-brand" : "w-fit border-border bg-surface-muted px-3 py-1.5 text-muted-foreground"}>{data.status.toLowerCase()}</Badge>
      </div>

      {isRunning ? (
        <Card className="border-brand-border bg-accent/50"><CardContent className="flex flex-col items-center justify-center py-20 text-center"><CircleDashed className="h-10 w-10 animate-spin text-brand" /><h2 className="mt-5 text-xl font-semibold">Reading the details</h2><p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">dawn is checking structure, keywords, evidence, and role alignment. The report will update automatically.</p></CardContent></Card>
      ) : data.status === "FAILED" ? (
        <Card className="border-danger-border bg-danger-soft"><CardContent className="py-12 text-center"><AlertTriangle className="mx-auto h-8 w-8 text-danger" /><h2 className="mt-4 text-xl font-semibold text-danger">The analysis did not finish</h2><p className="mt-2 text-sm text-danger/80">Error code: {data.errorCode || "ANALYSIS_FAILED"}. Check your AI provider configuration and try again.</p><Link to="/app/check" className={cn(buttonVariants({ variant: "outline" }), "mt-5")}>Try another check</Link></CardContent></Card>
      ) : (
        <>
          {scoringSource === "deterministic-fallback" && <p className="rounded-lg border border-warning-border bg-warning-soft p-3 text-sm text-warning" role="status">The AI review wasn't available for this check, so the score and recommendations come from dawn's rule-based ATS signals only. Run the check again later for an AI review.</p>}
          <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
            <Card className="overflow-hidden border-slate-950 bg-slate-950 text-white dark:border-brand-border">
              <CardContent className="flex h-full flex-col justify-between p-7">
                <div><p className="text-sm text-slate-400">Overall match score</p><div className="mt-5 flex items-end gap-3"><span className="text-7xl font-semibold tracking-tight">{data.overallScore ?? "—"}</span><span className="pb-2 text-slate-400">/ 100</span></div><p className="mt-3 text-teal-300">{scoreLabel(data.overallScore)}</p></div>
                <div className="mt-12 flex items-center gap-2 text-sm text-slate-300"><Sparkles className="h-4 w-4 text-teal-300" /> {scoringSource === "provider" ? "Powered by AI + deterministic ATS signals" : "Scored with dawn's rule-based ATS signals"}</div>
              </CardContent>
            </Card>
            <Card><CardHeader><CardTitle>Score breakdown</CardTitle><CardDescription>Five signals that shape the overall score.</CardDescription></CardHeader><CardContent className="space-y-5">{breakdown ? breakdownLabels.map(([key, label]) => { const value = breakdown[key] || 0; return <div key={key}><div className="mb-2 flex justify-between text-sm"><span>{label}</span><span className="font-semibold">{value}</span></div><div className={SCORE_BAR_TRACK_CLASS}><div className={`${SCORE_BAR_FILL_CLASS} ${scoreBarColor(value)} transition-all`} style={{ width: value + "%" }} /></div></div>; }) : <p className="text-sm text-muted-foreground">No breakdown available.</p>}</CardContent></Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <Card><CardHeader><CardTitle>Matched keywords</CardTitle><CardDescription>Terms your resume already supports.</CardDescription></CardHeader><CardContent><div className="flex flex-wrap gap-2">{data.matchedKeywordsJson?.length ? data.matchedKeywordsJson.map((keyword) => <Badge key={keyword} className="border-brand-border bg-accent text-accent-foreground"><Check className="mr-1 h-3 w-3" />{keyword}</Badge>) : <p className="text-sm text-muted-foreground">No matched keywords were found.</p>}</div></CardContent></Card>
            <Card>
              <CardHeader><CardTitle>Missing or unclear keywords</CardTitle><CardDescription>{missing.required.length ? "Terms the job lists as required come first. " : ""}Only add these when they are true for you.</CardDescription></CardHeader>
              <CardContent>
                {missing.required.length || missing.other.length ? (
                  <div className="space-y-4">
                    {missing.required.length > 0 && (
                      <div>
                        <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-danger">Required by the job</h3>
                        <ul className="flex flex-wrap gap-2" aria-label="Missing required keywords">
                          {missing.required.map((keyword) => <li key={keyword}><Badge className="border-danger-border bg-danger-soft text-danger"><AlertTriangle className="mr-1 h-3 w-3" aria-hidden="true" />{keyword}</Badge></li>)}
                        </ul>
                      </div>
                    )}
                    {missing.other.length > 0 && (
                      <div>
                        {missing.required.length > 0 && <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Other gaps</h3>}
                        <ul className="flex flex-wrap gap-2" aria-label="Other missing keywords">
                          {missing.other.map((keyword) => <li key={keyword}><Badge className="border-warning-border bg-warning-soft text-warning">{keyword}</Badge></li>)}
                        </ul>
                      </div>
                    )}
                  </div>
                ) : <p className="text-sm text-muted-foreground">No obvious gaps found.</p>}
              </CardContent>
            </Card>
          </div>

          <JobProgressCard analysis={data} />

          <Card><CardHeader><CardTitle>Recommendations</CardTitle><CardDescription>Prioritized actions for your next revision.</CardDescription></CardHeader><CardContent className="space-y-4">{data.recommendationsJson?.length ? data.recommendationsJson.map((recommendation) => <div key={recommendation.id} className="rounded-2xl border p-5"><div className="flex items-start gap-3"><div className="mt-0.5 rounded-xl bg-accent p-2"><Lightbulb className="h-4 w-4 text-brand" /></div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-medium">{recommendation.title}</h3><Badge className={recommendation.severity === "high" ? "border-danger-border bg-danger-soft text-danger" : recommendation.severity === "medium" ? "border-warning-border bg-warning-soft text-warning" : "border-border bg-surface-muted text-muted-foreground"}>{recommendation.severity}</Badge><span className="text-xs text-muted-foreground">{recommendation.section}</span></div><p className="mt-2 text-sm leading-6 text-muted-foreground">{recommendation.explanation}</p><p className="mt-3 rounded-xl bg-surface-muted px-3 py-2 text-sm text-subtle"><strong>Try:</strong> {recommendation.suggestedAction}</p></div></div></div>) : <div className="flex items-center gap-3 rounded-2xl bg-accent p-4 text-sm text-accent-foreground"><Sparkles className="h-4 w-4" />No recommendations were returned for this analysis.</div>}</CardContent></Card>
        </>
      )}

      <div className="flex flex-wrap gap-3">
        {data.status === "COMPLETED" && data.resume?.sourceType === "BUILDER" && (
          <Link to={`/app/analyses/${data.id}/tailor`} className={buttonVariants()}><Sparkles className="h-4 w-4" /> Tailor a copy for this job</Link>
        )}
        {data.status === "COMPLETED" && data.resume?.sourceType === "IMPORTED" && (
          <Link to={`/app/resumes/import/${encodeURIComponent(data.resumeId)}`} className={buttonVariants()}><PenLine className="h-4 w-4" /> Edit in Builder to tailor</Link>
        )}
        <Link to={`/app/check?resumeId=${encodeURIComponent(data.resumeId)}&jobId=${encodeURIComponent(data.jobDescriptionId)}`} className={buttonVariants({ variant: data.status === "COMPLETED" ? "outline" : "default" })}><Radar className="h-4 w-4" /> Run another check</Link>
      </div>
    </div>
  );
}
