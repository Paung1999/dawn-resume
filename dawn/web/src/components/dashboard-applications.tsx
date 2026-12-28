import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { localToday, needsFollowUp, stageLabel } from "@/lib/applications";
import type { ApplicationStatus } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SUMMARY_STAGES: ApplicationStatus[] = ["SAVED", "APPLIED", "INTERVIEW", "OFFER"];

function CountRow({ label, count, to, highlight }: { label: string; count: number; to: string; highlight?: string }) {
  return (
    <li>
      <Link to={to} className="flex min-h-[3.25rem] items-center justify-between gap-4 border-b border-panel-line transition-colors hover:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span>{label}</span>
        <span className={cn("text-[1.375rem] font-semibold tabular-nums", count === 0 ? "text-muted-foreground" : highlight)}>{count}</span>
      </Link>
    </li>
  );
}

/** How many applications are in each stage, and how many follow-ups are due. `wide` lays the counts side by side when the card has the row to itself. */
export function DashboardApplications({ wide = false }: { wide?: boolean }) {
  const jobs = useQuery({ queryKey: ["jobs"], queryFn: api.listJobs });
  const all = jobs.data ?? [];
  const today = localToday();
  const due = all.filter((job) => needsFollowUp(job, today)).length;

  return (
    <section aria-labelledby="dashboard-applications-heading" className="bg-secondary px-6 pb-7 pt-6 sm:px-7">
      <h2 id="dashboard-applications-heading" className="text-[1.375rem] font-semibold leading-tight">Applications</h2>
      {jobs.isLoading ? <p className="mt-3 text-muted-foreground">Loading applications...</p> : jobs.isError ? (
        <div className="mt-3 space-y-3" role="alert">
          <p className="text-danger">Could not load your applications.</p>
          <Button type="button" variant="outline" size="sm" disabled={jobs.isFetching} onClick={() => void jobs.refetch()}>{jobs.isFetching ? "Retrying..." : "Retry"}</Button>
        </div>
      ) : all.length === 0 ? (
        <p className="mt-3 text-muted-foreground">Save a job to start tracking your applications. <Link to="/app/jobs" className="font-medium text-brand underline underline-offset-4">Add a job</Link></p>
      ) : (
        <ul className={cn("mt-2", wide && "sm:flex sm:gap-10 sm:[&>li]:flex-1")} aria-label="Applications by stage">
          {SUMMARY_STAGES.map((stage) => (
            <CountRow key={stage} label={stageLabel(stage)} count={all.filter((job) => job.applicationStatus === stage).length} to={`/app/jobs?stage=${stage}`} highlight={stage === "INTERVIEW" || stage === "OFFER" ? "text-brand" : undefined} />
          ))}
          {due > 0 && <CountRow label="Follow-ups due" count={due} to="/app/jobs?stage=followups" highlight="text-warning" />}
        </ul>
      )}
    </section>
  );
}
