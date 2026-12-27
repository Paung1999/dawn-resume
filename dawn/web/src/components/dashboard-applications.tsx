import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { localToday, needsFollowUp, stageLabel } from "@/lib/applications";
import type { ApplicationStatus } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const SUMMARY_STAGES: ApplicationStatus[] = ["SAVED", "APPLIED", "INTERVIEW", "OFFER"];

function CountRow({ label, count, to, highlight }: { label: string; count: number; to: string; highlight?: string }) {
  return (
    <li>
      <Link to={to} className="-mx-2 flex min-h-12 items-center justify-between gap-4 rounded-lg px-2 transition hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span>{label}</span>
        <span className={cn("text-xl font-semibold tabular-nums", count === 0 ? "text-muted-foreground" : highlight)}>{count}</span>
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
    <Card className="p-6">
      <h2 className="text-xl font-semibold">Applications</h2>
      {jobs.isLoading ? <p className="mt-3 text-sm text-muted-foreground">Loading applications...</p> : jobs.isError ? (
        <div className="mt-3 space-y-3" role="alert">
          <p className="text-sm text-danger">Could not load your applications.</p>
          <Button type="button" variant="outline" size="sm" disabled={jobs.isFetching} onClick={() => void jobs.refetch()}>{jobs.isFetching ? "Retrying..." : "Retry"}</Button>
        </div>
      ) : all.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Save a job to start tracking your applications. <Link to="/app/jobs" className="font-medium text-brand underline underline-offset-4">Add a job</Link></p>
      ) : (
        <ul className={cn("mt-3 divide-y", wide && "sm:flex sm:gap-10 sm:divide-y-0 sm:[&>li]:flex-1")} aria-label="Applications by stage">
          {SUMMARY_STAGES.map((stage) => (
            <CountRow key={stage} label={stageLabel(stage)} count={all.filter((job) => job.applicationStatus === stage).length} to={`/app/jobs?stage=${stage}`} highlight={stage === "INTERVIEW" || stage === "OFFER" ? "text-brand" : undefined} />
          ))}
          {due > 0 && <CountRow label="Follow-ups due" count={due} to="/app/jobs?stage=followups" highlight="text-warning" />}
        </ul>
      )}
    </Card>
  );
}
