import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { ChecksTable, jobCheckRow, refreshWhileRunning } from "@/components/checks-table";

const SHOWN = 4;

/** The latest resume-to-job checks. */
export function DashboardChecks() {
  const { user } = useAuth();
  const analyses = useQuery({ queryKey: ["analyses", user?.id], queryFn: () => api.listAnalyses(), refetchInterval: refreshWhileRunning });

  return (
    <section aria-labelledby="dashboard-checks-heading">
      <div className="flex min-h-11 items-center justify-between gap-4">
        <h2 id="dashboard-checks-heading" className="text-[1.375rem] font-semibold leading-tight">Recent checks</h2>
        {Boolean(analyses.data?.length) && <Link to="/app/check#past-checks" className="inline-flex min-h-11 items-center rounded font-semibold text-brand underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">See all</Link>}
      </div>
      {analyses.isLoading ? <p className="mt-3 text-muted-foreground">Loading your checks...</p> : analyses.isError ? (
        <div className="mt-3 space-y-3" role="alert">
          <p className="text-danger">Could not load your recent checks.</p>
          <Button type="button" variant="outline" size="sm" disabled={analyses.isFetching} onClick={() => void analyses.refetch()}>{analyses.isFetching ? "Retrying..." : "Retry"}</Button>
        </div>
      ) : analyses.data?.length ? (
        <ChecksTable rows={analyses.data.slice(0, SHOWN).map(jobCheckRow)} labelledBy="dashboard-checks-heading" />
      ) : (
        <div className="mt-3">
          <p className="text-muted-foreground">No checks yet. Compare a resume with a job description to see what matches and what is missing.</p>
          <Link to="/app/check" className={cn(buttonVariants({ variant: "outline" }), "mt-4")}>Start a check</Link>
        </div>
      )}
    </section>
  );
}
