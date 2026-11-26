import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BellRing } from "lucide-react";
import { api } from "@/lib/api";
import { formatDateOnly, localToday, needsFollowUp } from "@/lib/applications";
import type { ApplicationStatus } from "@/lib/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const SUMMARY_STAGES: Array<{ value: ApplicationStatus; label: string }> = [
  { value: "SAVED", label: "Saved" },
  { value: "APPLIED", label: "Applied" },
  { value: "INTERVIEW", label: "Interview" },
  { value: "OFFER", label: "Offer" }
];

/** Overview of the job search: how many applications are in each stage, and follow-ups due. */
export function DashboardApplications() {
  const jobs = useQuery({ queryKey: ["jobs"], queryFn: api.listJobs });
  const all = jobs.data ?? [];
  const today = localToday();
  const due = all
    .filter((job) => needsFollowUp(job, today))
    .sort((left, right) => (left.followUpAt ?? "").localeCompare(right.followUpAt ?? ""));

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <div><CardTitle>Applications</CardTitle><CardDescription className="mt-1">Where each job you've saved stands.</CardDescription></div>
        <Link to="/app/jobs" className="text-sm font-medium text-brand hover:underline">View all</Link>
      </CardHeader>
      <CardContent className="space-y-5">
        {jobs.isLoading ? <p className="text-sm text-muted-foreground">Loading applications...</p> : jobs.isError ? (
          <p className="text-sm text-danger" role="alert">Could not load your applications.</p>
        ) : all.length === 0 ? (
          <p className="text-sm text-muted-foreground">Save a job to start tracking your applications. <Link to="/app/jobs" className="font-medium text-brand hover:underline">Add a job</Link></p>
        ) : (
          <>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Applications by stage">
              {SUMMARY_STAGES.map((stage) => (
                <li key={stage.value}>
                  <Link to={`/app/jobs?stage=${stage.value}`} className="block rounded-xl bg-surface-muted p-3 transition hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="block text-xs text-muted-foreground">{stage.label}</span>
                    <span className="mt-1 block text-2xl font-semibold tabular-nums">{all.filter((job) => job.applicationStatus === stage.value).length}</span>
                  </Link>
                </li>
              ))}
            </ul>
            {due.length > 0 && (
              <div>
                <h3 className="flex items-center gap-2 text-sm font-medium"><BellRing className="h-4 w-4 text-warning" aria-hidden="true" />Follow-ups due</h3>
                <ul className="mt-2 divide-y text-sm">
                  {due.slice(0, 3).map((job) => (
                    <li key={job.id} className="flex items-center justify-between gap-3 py-2">
                      <span className="min-w-0 truncate">{job.title}{job.company ? ` at ${job.company}` : ""}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{job.followUpAt && job.followUpAt.slice(0, 10) < today ? `Overdue · ${formatDateOnly(job.followUpAt)}` : "Today"}</span>
                    </li>
                  ))}
                </ul>
                <Link to="/app/jobs?stage=followups" className="mt-2 inline-block text-sm font-medium text-brand hover:underline">
                  {due.length > 3 ? `See all ${due.length} follow-ups` : "Open follow-ups"}
                </Link>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
