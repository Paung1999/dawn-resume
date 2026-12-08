import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, FilePenLine, Radar, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { cn, formatDate, scoreLabel } from "@/lib/utils";
import { usePageTitle } from "@/lib/use-page-title";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";
import { DashboardResumes } from "@/components/dashboard-resumes";
import { DashboardApplications } from "@/components/dashboard-applications";

function greetingFor(date: Date) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 18) return "Good afternoon";
  return "Good evening";
}

export function DashboardPage() {
  usePageTitle("Overview");
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const analyses = useQuery({ queryKey: ["analyses", user?.id], queryFn: () => api.listAnalyses() });

  const latest = analyses.isError ? undefined : analyses.data?.[0];
  const completed = analyses.data?.filter((analysis) => analysis.status === "COMPLETED").length || 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Your workspace</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{greetingFor(new Date())}, {user?.name.split(" ")[0]}.</h1>
          <p className="mt-2 max-w-xl text-muted-foreground">A clearer resume is a small daily advantage. Let’s make the next version count.</p>
        </div>
        <div className="flex gap-2">
          <div className="flex flex-wrap gap-2"><Link to="/app/resumes/new" className={buttonVariants()}><FilePenLine className="h-4 w-4" aria-hidden="true" /> Build a resume</Link><Link to="/app/check" className={buttonVariants({ variant: "outline" })}><Radar className="h-4 w-4" aria-hidden="true" /> Run a check</Link></div>
        </div>
      </div>

      {searchParams.get("builder") === "complete" && <div className="rounded-2xl border border-brand-border bg-accent p-4 text-sm text-accent-foreground" role="status"><p className="font-semibold">Resume saved successfully.</p><p className="mt-1 text-accent-foreground/80">Your completed builder draft is saved and ready for your next review.</p></div>}

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-3"><CardDescription>Analyses tracked</CardDescription><CardTitle className="metric-number">{analyses.isError ? "—" : analyses.data?.length ?? "—"}</CardTitle></CardHeader>
          <CardContent><p className="text-sm text-muted-foreground">Review the latest signals from your resume checks.</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3"><CardDescription>Checks completed</CardDescription><CardTitle className="metric-number">{analyses.isLoading || analyses.isError ? "—" : completed}</CardTitle></CardHeader>
          <CardContent><p className="text-sm text-muted-foreground">Each check combines ATS signals with AI review.</p></CardContent>
        </Card>
        <Card className="border-brand-border bg-accent/60">
          <CardHeader className="pb-3"><CardDescription>Latest score</CardDescription><CardTitle className="metric-number text-accent-foreground">{latest?.overallScore ?? "—"}</CardTitle></CardHeader>
          <CardContent><p className="text-sm text-accent-foreground/70">{analyses.isError ? "Could not load your latest score." : latest ? scoreLabel(latest.overallScore) : "Run your first check to see a score."}</p></CardContent>
        </Card>
      </div>

      {/* minmax(0,1fr) stops long truncated names from widening the column past the screen. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
        <DashboardApplications />

        <DashboardResumes />

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div><CardTitle>Recent analysis</CardTitle><CardDescription className="mt-1">Your latest resume-to-job comparisons.</CardDescription></div>
            <Link to="/app/analyses" className="text-sm font-medium text-brand hover:underline">View all</Link>
          </CardHeader>
          <CardContent>
            {analyses.isLoading ? <p className="text-sm text-muted-foreground">Loading analysis history...</p> :
              analyses.isError ? (
                <div className="flex flex-col items-center gap-3 rounded-2xl border border-danger-border bg-danger-soft p-6 text-center" role="alert">
                  <p className="text-sm text-danger">Could not load recent analysis.</p>
                  <Button type="button" variant="outline" size="sm" disabled={analyses.isFetching} onClick={() => void analyses.refetch()}>
                    {analyses.isFetching ? "Retrying..." : "Retry"}
                  </Button>
                </div>
              ) : analyses.data?.length ? (
                <div className="divide-y">
                  {analyses.data.slice(0, 4).map((analysis) => (
                    <Link key={analysis.id} to={"/app/analyses/" + analysis.id} className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0 hover:bg-surface-muted">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted"><Radar className="h-4 w-4 text-muted-foreground" /></div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{analysis.resumeId.slice(0, 10)} against {analysis.jobDescriptionId.slice(0, 10)}</p>
                          <p className="text-xs text-muted-foreground">{formatDate(analysis.createdAt)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge className={analysis.status === "COMPLETED" ? "border-brand-border bg-accent text-brand" : "border-border bg-surface-muted text-muted-foreground"}>{analysis.status.toLowerCase()}</Badge>
                        <span className="font-semibold">{analysis.overallScore ?? "—"}</span>
                        <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed p-8 text-center">
                  <Sparkles className="mx-auto h-6 w-6 text-brand" />
                  <p className="mt-3 font-medium">Your first insight is waiting.</p>
                  <p className="mt-1 text-sm text-muted-foreground">Upload a resume and compare it with a job description.</p>
                  <Link to="/app/check" className={cn(buttonVariants({ size: "sm" }), "mt-4")}>Start a check</Link>
                </div>
              )}
          </CardContent>
        </Card>

      </div>
    </div>
  );
}
