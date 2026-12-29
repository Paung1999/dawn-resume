import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { api, ApiError } from "@/lib/api";
import { checkLines, fixesFor, REPORT_SECTIONS, reportHeadline } from "@/lib/resume-report";
import type { ResumeCheck, ResumeCheckItem } from "@/lib/types";
import { usePageTitle } from "@/lib/use-page-title";
import { cn, formatDate } from "@/lib/utils";
import { AllChecksLink, ReportHeader, ReportMessage } from "@/components/report-message";
import { OutOf100 } from "@/components/out-of";
import { CheckingPanel } from "@/components/checking-panel";
import { ResumeFixes } from "@/components/resume-fixes";
import { Button, buttonVariants } from "@/components/ui/button";

const STATUS: Record<ResumeCheckItem["status"], { label: string; className: string }> = {
  PASS: { label: "Good", className: "text-brand" },
  WARNING: { label: "Improve", className: "text-warning" },
  FAIL: { label: "Improve", className: "text-warning" },
  UNAVAILABLE: { label: "Not checked", className: "text-muted-foreground" }
};
const NO_LINES: NonNullable<ResumeCheck["linesWithoutResult"]> = [];

function describeCheck({ grade, resume, resumeVersion, createdAt }: ResumeCheck) {
  const version = resume?.sourceType === "BUILDER" && resumeVersion ? `, version ${resumeVersion.versionNumber}` : "";
  return `${grade ? `Grade ${grade}. ` : ""}${resume?.name ?? "Resume"}${version}, checked ${formatDate(createdAt)}.`;
}

/** The AI review's own words, unless they come from the test provider. */
function aiSummaryOf(report: ResumeCheck) {
  return report.aiMetadataJson?.provider === "mock" ? null : report.semanticAnalysisJson?.aiSummary;
}

function EverythingChecked({ report }: { report: ResumeCheck }) {
  return (
    <section aria-labelledby="checked-heading">
      <h2 id="checked-heading" className="text-[1.375rem] font-semibold leading-tight">Everything dawn checked</h2>
      <div className="mt-4 border-t border-foreground">
        {REPORT_SECTIONS.map(({ key, title, question }, index) => {
          const section = report[key];
          if (!section) return null;
          const aiSummary = key === "semanticAnalysisJson" ? aiSummaryOf(report) : null;
          return (
            <details key={key} open={index === 0} className="group border-b">
              <summary className="grid min-h-16 cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto_1rem] items-center gap-4 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                <span><span className="block text-lg font-semibold leading-snug">{title}</span><span className="block text-muted-foreground">{question}</span></span>
                <span className="text-2xl font-semibold tabular-nums"><span className="sr-only">Score: </span>{section.score}<OutOf100 className="text-base" /></span>
                <Plus aria-hidden="true" className="h-[1.125rem] w-[1.125rem] group-open:rotate-45" />
              </summary>
              <ul className="mb-4 mt-1">
                {checkLines(section).map((line) => (
                  <li key={line.id} className="flex justify-between gap-4 border-t py-2.5">
                    <span className="min-w-0 break-words">{line.label}{line.detail && <span className="block text-muted-foreground">{line.detail}</span>}</span>
                    <span className={cn("shrink-0", STATUS[line.status].className)}>{STATUS[line.status].label}</span>
                  </li>
                ))}
              </ul>
              {aiSummary && <p className="mb-5 max-w-[68ch] break-words"><span className="font-semibold">AI review: </span>{aiSummary}</p>}
            </details>
          );
        })}
      </div>
      <p className="mt-5 max-w-[68ch] text-muted-foreground">The score is advice. It can't predict what an employer's system will do.</p>
    </section>
  );
}

export function ResumeCheckReportPage() {
  usePageTitle("Resume report");
  const { resumeCheckId } = useParams();
  const queryClient = useQueryClient();
  const check = useQuery({
    queryKey: ["resume-check", resumeCheckId],
    queryFn: () => api.getResumeCheck(resumeCheckId!),
    enabled: Boolean(resumeCheckId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "QUEUED" || status === "PROCESSING" ? 1500 : false;
    }
  });
  const change = useMutation({
    mutationFn: async (action: "retry" | "cancel") => { await (action === "retry" ? api.retryResumeCheck(resumeCheckId!) : api.cancelResumeCheck(resumeCheckId!)); },
    // Also after an error: the check may have moved on in the meantime.
    onSettled: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ["resume-check", resumeCheckId] }),
      queryClient.invalidateQueries({ queryKey: ["resume-checks"] })
    ])
  });

  if (check.isLoading) return <p className="text-muted-foreground">Loading your report...</p>;
  if (check.isError || !check.data) return <div><AllChecksLink /><ReportMessage title="This report could not be loaded"><p className="mt-1.5 text-muted-foreground">It may have been deleted, or the connection dropped.</p></ReportMessage></div>;

  const data = check.data;
  const completed = data.status === "COMPLETED";
  const isRunning = data.status === "QUEUED" || data.status === "PROCESSING";
  const fixes = completed ? fixesFor(data) : [];
  const resumeId = encodeURIComponent(data.resumeId);
  const edit = data.resume?.sourceType === "BUILDER" ? `/app/resumes/${resumeId}/build/heading` : `/app/resumes/import/${resumeId}`;
  const error = change.error && <p role="alert" className="mt-4 text-danger">{change.error instanceof ApiError ? change.error.message : "That did not work. Try again."}</p>;

  if (isRunning) {
    return (
      <div>
        <AllChecksLink />
        <CheckingPanel title="Checking your resume" text="Dee is reading it line by line. This usually takes a few seconds, and the report opens here by itself." subject={data.resume?.name ?? "Your resume"}>
          {data.status === "QUEUED" && <Button type="button" variant="outline" className="mt-5" disabled={change.isPending} onClick={() => change.mutate("cancel")}>{change.isPending ? "Cancelling..." : "Cancel"}</Button>}
          {error}
        </CheckingPanel>
      </div>
    );
  }

  return (
    <div>
      <AllChecksLink />
      <ReportHeader
        score={completed ? data.overallScore ?? null : undefined}
        title={completed && data.overallScore != null ? reportHeadline(data.overallScore, fixes.length) : "Resume report"}
        detail={describeCheck(data)}
      >
        {completed && data.resume && <Link to={edit} className={cn(buttonVariants(), "text-base")}>Edit in Builder</Link>}
        {completed && data.resume && <Link to={`/app/check?resumeId=${resumeId}`} className={cn(buttonVariants({ variant: "outline" }), "text-base")}>Compare with a job</Link>}
      </ReportHeader>

      {data.status === "FAILED" && (
        <ReportMessage title="The check did not finish">
          <p className="mt-1.5 max-w-[56ch] text-muted-foreground">Your resume is safe. Try again, and if it keeps failing, note this code: {data.errorCode || "RESUME_CHECK_FAILED"}.</p>
          <Button type="button" className="mt-5" disabled={change.isPending} onClick={() => change.mutate("retry")}>{change.isPending ? "Trying again..." : "Try again"}</Button>
          {error}
        </ReportMessage>
      )}
      {data.status === "CANCELLED" && (
        <ReportMessage title="This check was cancelled">
          <Link to={`/app/check?mode=none&resumeId=${resumeId}`} className={cn(buttonVariants(), "mt-5")}>Check again</Link>
        </ReportMessage>
      )}

      {completed && (
        <div className="mt-9 space-y-14">
          {data.aiMetadataJson?.aiAvailable === false && <p className="!mb-8 border-l-[3px] border-warning bg-warning-soft p-4 text-warning" role="status">The AI review wasn't available for this check, so the score and advice come from dawn's rules only. Check again later for an AI review.</p>}
          <ResumeFixes key={data.id} fixes={fixes} resumeText={data.resumeVersion?.plainText} lines={data.linesWithoutResult ?? NO_LINES} />
          <EverythingChecked report={data} />
        </div>
      )}
    </div>
  );
}
