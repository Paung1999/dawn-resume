import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Analysis } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";

const SHOWN = 4;
const STATUS_LABEL: Record<Exclude<Analysis["status"], "COMPLETED">, string> = {
  QUEUED: "Waiting",
  PROCESSING: "Checking",
  FAILED: "Failed",
  CANCELLED: "Cancelled"
};

function resumeLabel(analysis: Analysis) {
  const name = analysis.resume?.name ?? "Deleted resume";
  return analysis.resumeVersion ? `${name}, version ${analysis.resumeVersion.versionNumber}` : name;
}

/** The latest resume-to-job checks. */
export function DashboardChecks() {
  const { user } = useAuth();
  const analyses = useQuery({ queryKey: ["analyses", user?.id], queryFn: () => api.listAnalyses() });

  return (
    <section aria-labelledby="dashboard-checks-heading">
      <div className="flex min-h-11 items-center justify-between gap-4">
        <h2 id="dashboard-checks-heading" className="text-[1.375rem] font-semibold leading-tight">Recent checks</h2>
        {Boolean(analyses.data?.length) && <Link to="/app/analyses" className="inline-flex min-h-11 items-center rounded font-semibold text-brand underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">See all</Link>}
      </div>
      {analyses.isLoading ? <p className="mt-3 text-muted-foreground">Loading your checks...</p> : analyses.isError ? (
        <div className="mt-3 space-y-3" role="alert">
          <p className="text-danger">Could not load your recent checks.</p>
          <Button type="button" variant="outline" size="sm" disabled={analyses.isFetching} onClick={() => void analyses.refetch()}>{analyses.isFetching ? "Retrying..." : "Retry"}</Button>
        </div>
      ) : analyses.data?.length ? (
        <table className="w-full table-fixed text-left">
          <thead className="text-[0.9375rem] text-muted-foreground">
            <tr className="border-b border-foreground">
              <th scope="col" className="w-[42%] py-2.5 pr-4 font-medium">Job</th>
              <th scope="col" className="py-2.5 pr-4 font-medium">Resume</th>
              <th scope="col" className="hidden w-36 py-2.5 pr-4 font-medium sm:table-cell">Checked</th>
              <th scope="col" className="w-20 py-2.5 text-right font-medium">Score</th>
            </tr>
          </thead>
          <tbody>
            {analyses.data.slice(0, SHOWN).map((analysis) => (
              <tr key={analysis.id} className="border-b align-top">
                <th scope="row" className="break-words py-3.5 pr-4 font-normal">
                  <Link to={`/app/analyses/${analysis.id}`} className="rounded font-semibold underline underline-offset-4 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{analysis.jobDescription?.title ?? "Deleted job"}</Link>
                  {analysis.jobDescription?.company && <span className="block text-muted-foreground">{analysis.jobDescription.company}</span>}
                </th>
                <td className="break-words py-3.5 pr-4">{resumeLabel(analysis)}</td>
                <td className="hidden py-3.5 pr-4 sm:table-cell">{formatDate(analysis.createdAt)}</td>
                <td className="py-3.5 text-right">
                  {analysis.status === "COMPLETED"
                    ? <span className="text-xl font-semibold tabular-nums">{analysis.overallScore ?? "—"}</span>
                    : <span className={cn("text-sm", analysis.status === "FAILED" ? "text-danger" : "text-muted-foreground")}>{STATUS_LABEL[analysis.status]}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="mt-3">
          <p className="text-muted-foreground">No checks yet. Compare a resume with a job description to see what matches and what is missing.</p>
          <Link to="/app/check" className={cn(buttonVariants(), "mt-4")}>Start a check</Link>
        </div>
      )}
    </section>
  );
}
