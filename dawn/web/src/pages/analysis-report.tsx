import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { usePageTitle } from "@/lib/use-page-title";
import { api } from "@/lib/api";
import { cn, formatDate } from "@/lib/utils";
import type { Analysis } from "@/lib/types";
import { buttonVariants } from "@/components/ui/button";
import { JobProgressCard } from "@/components/job-progress-card";
import { KeywordLists } from "@/components/keyword-lists";
import { MatchProofSection } from "@/components/match-proof";
import { ScoreTable } from "@/components/score-table";

const SEVERITY = { high: "Do first", medium: "Worth doing", low: "Optional" } as const;

/** How the check was scored. Older analyses saved no source; they were scored with AI. */
function scoringSourceOf(metadata: Analysis["aiMetadataJson"]) {
  const value = metadata?.aiSource;
  return value === "deterministic" || value === "deterministic-fallback" ? value : "provider";
}

function describeCheck({ jobDescription, resume, resumeVersion, createdAt }: Analysis) {
  const version = resume?.sourceType === "BUILDER" && resumeVersion ? `, version ${resumeVersion.versionNumber}` : "";
  return `${jobDescription?.company ? `${jobDescription.company}. ` : ""}${resume?.name ?? "Resume"}${version}, checked ${formatDate(createdAt)}.`;
}

function AllChecks() {
  return <Link to="/app/check#past-checks" className="-my-2.5 inline-block rounded py-2.5 text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">All checks</Link>;
}

function Message({ title, children }: { title: string; children: ReactNode }) {
  return <div className="mt-8 bg-secondary px-5 py-10 sm:px-8"><h2 className="text-[1.375rem] font-semibold leading-tight">{title}</h2>{children}</div>;
}

export function AnalysisReportPage() {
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
  usePageTitle("Match report");

  if (analysis.isLoading) return <p className="text-muted-foreground">Loading your report...</p>;
  if (analysis.isError || !analysis.data) return <div><AllChecks /><Message title="This report could not be loaded"><p className="mt-1.5 text-muted-foreground">It may have been deleted, or the connection dropped.</p></Message></div>;

  const data = analysis.data;
  const completed = data.status === "COMPLETED";
  const isRunning = data.status === "QUEUED" || data.status === "PROCESSING";
  const scoringSource = scoringSourceOf(data.aiMetadataJson);
  const usedAi = scoringSource === "provider";
  const isUpload = data.resume?.sourceType === "IMPORTED";
  const resumeText = data.resumeVersion?.plainText;
  const again = `/app/check?${new URLSearchParams({ resumeId: data.resumeId, jobId: data.jobDescriptionId })}`;

  return (
    <div>
      <AllChecks />
      <div className="mt-4 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
        <div className="flex min-w-0 flex-wrap items-center gap-x-8 gap-y-3">
          {completed && <p className="py-1 text-[5rem] font-semibold leading-[0.85] tracking-tight tabular-nums sm:text-[6rem]"><span className="sr-only">Score: </span>{data.overallScore ?? "—"}<span className="sr-only"> out of 100</span></p>}
          <div className="min-w-0 flex-1 basis-64">
            <h1 className="break-words text-3xl font-semibold leading-tight tracking-tight sm:text-4xl lg:text-[2.5rem]">{data.jobDescription?.title ?? "Match report"}</h1>
            <p className="mt-1.5 break-words text-muted-foreground">{describeCheck(data)}</p>
          </div>
        </div>
        {!isRunning && (
          <div className="flex shrink-0 flex-wrap gap-3">
            {completed && data.resume?.sourceType === "BUILDER" && <Link to={`/app/analyses/${data.id}/tailor`} className={cn(buttonVariants(), "text-base")}>Tailor a copy</Link>}
            {completed && isUpload && <Link to={`/app/resumes/import/${encodeURIComponent(data.resumeId)}`} className={cn(buttonVariants(), "text-base")}>Edit in Builder</Link>}
            <Link to={again} className={cn(buttonVariants({ variant: completed ? "outline" : "default" }), "text-base")}>Check again</Link>
          </div>
        )}
      </div>

      {isRunning && <div role="status"><Message title="Checking the match"><p className="mt-1.5 max-w-[56ch] text-muted-foreground">dawn is comparing your resume with the job. This usually takes a few seconds, and the report opens here by itself.</p></Message></div>}
      {data.status === "FAILED" && <Message title="The check did not finish"><p className="mt-1.5 max-w-[56ch] text-muted-foreground">Your resume and job are safe. Check again, and if it keeps failing, note this code: {data.errorCode || "ANALYSIS_FAILED"}.</p></Message>}
      {data.status === "CANCELLED" && <Message title="This check was cancelled"><p className="mt-1.5 text-muted-foreground">Check again to get a score.</p></Message>}

      {completed && (
        <div className="mt-9 space-y-14">
          {scoringSource === "deterministic-fallback" && <p className="!mb-8 border-l-[3px] border-warning bg-warning-soft p-4 text-warning" role="status">The AI review wasn't available for this check, so the score and advice come from dawn's rules only. Check again later for an AI review.</p>}
          {data.proofJson?.requirements.length && resumeText
            ? <MatchProofSection key={data.id} proof={data.proofJson} resumeText={resumeText} matchedKeywords={data.matchedKeywordsJson ?? []} usedAi={usedAi} fix={isUpload ? "Edit in Builder" : "Tailor a copy"} />
            : <KeywordLists analysis={data} />}

          <ScoreTable analysis={data} usedAi={usedAi} />

          {Boolean(data.recommendationsJson?.length) && (
            <section aria-labelledby="advice-heading">
              <h2 id="advice-heading" className="text-[1.375rem] font-semibold leading-tight">Advice</h2>
              <ul className="mt-3 border-t border-foreground">
                {data.recommendationsJson!.map((item) => (
                  <li key={item.id} className="border-b py-5">
                    <p className="text-[0.9375rem] text-muted-foreground">{SEVERITY[item.severity]}</p>
                    <h3 className="break-words text-[1.1875rem] font-semibold leading-snug">{item.title}</h3>
                    <p className="mt-1 max-w-[68ch] break-words text-muted-foreground">{item.explanation}</p>
                    <p className="mt-2 max-w-[68ch] break-words">{item.suggestedAction}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <JobProgressCard analysis={data} />
        </div>
      )}
    </div>
  );
}
