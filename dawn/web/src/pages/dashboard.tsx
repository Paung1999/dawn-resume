import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, FilePenLine, FileText, Plus, Radar, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { cn, formatDate, scoreLabel } from "@/lib/utils";
import { usePageTitle } from "@/lib/use-page-title";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";

export function DashboardPage() {
  usePageTitle("Overview");
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const analyses = useQuery({ queryKey: ["analyses", user?.id], queryFn: api.listAnalyses });
  const builderResumes = useQuery({ queryKey: ["builder-resumes"], queryFn: api.listBuilderResumes });

  const latest = analyses.isError ? undefined : analyses.data?.[0];
  const completed = analyses.data?.filter((analysis) => analysis.status === "COMPLETED").length || 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Your workspace</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Good morning, {user?.name.split(" ")[0]}.</h1>
          <p className="mt-2 max-w-xl text-muted-foreground">A clearer resume is a small daily advantage. Let’s make the next version count.</p>
        </div>
        <div className="flex gap-2">
          <div className="flex flex-wrap gap-2"><Link to="/app/resumes/new" className={buttonVariants()}><FilePenLine className="h-4 w-4" aria-hidden="true" /> Build a resume</Link><Link to="/app/check" className={buttonVariants({ variant: "outline" })}><Radar className="h-4 w-4" aria-hidden="true" /> Run a check</Link></div>
        </div>
      </div>

      {searchParams.get("builder") === "complete" && <div className="rounded-2xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-950" role="status"><p className="font-semibold">Resume saved successfully.</p><p className="mt-1 text-teal-900/80">Your completed builder draft is saved and ready for your next review.</p></div>}

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-3"><CardDescription>Analyses tracked</CardDescription><CardTitle className="metric-number">{analyses.isError ? "—" : analyses.data?.length ?? "—"}</CardTitle></CardHeader>
          <CardContent><p className="text-sm text-muted-foreground">Review the latest signals from your resume checks.</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3"><CardDescription>Checks completed</CardDescription><CardTitle className="metric-number">{analyses.isLoading || analyses.isError ? "—" : completed}</CardTitle></CardHeader>
          <CardContent><p className="text-sm text-muted-foreground">Each check combines ATS signals with AI review.</p></CardContent>
        </Card>
        <Card className="border-teal-200 bg-teal-50/60">
          <CardHeader className="pb-3"><CardDescription>Latest score</CardDescription><CardTitle className="metric-number text-teal-950">{latest?.overallScore ?? "—"}</CardTitle></CardHeader>
          <CardContent><p className="text-sm text-teal-900/70">{analyses.isError ? "Could not load your latest score." : latest ? scoreLabel(latest.overallScore) : "Run your first check to see a score."}</p></CardContent>
        </Card>
      </div>

      {/* minmax(0,1fr) stops long truncated names from widening the column past the screen. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-4">
            <div><CardTitle>Your resumes</CardTitle><CardDescription className="mt-1">Pick up a builder draft where you left off.</CardDescription></div>
            <Link to="/app/resumes/new" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "shrink-0")}><Plus className="h-4 w-4" aria-hidden="true" /> New resume</Link>
          </CardHeader>
          <CardContent>
            {builderResumes.isLoading ? <p className="text-sm text-muted-foreground">Loading your resumes...</p> :
              builderResumes.isError ? (
                <div className="flex flex-col items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-6 text-center" role="alert">
                  <p className="text-sm text-red-700">Could not load your resumes.</p>
                  <Button type="button" variant="outline" size="sm" disabled={builderResumes.isFetching} onClick={() => void builderResumes.refetch()}>
                    {builderResumes.isFetching ? "Retrying..." : "Retry"}
                  </Button>
                </div>
              ) : builderResumes.data?.length ? (
                <ul className="divide-y">
                  {builderResumes.data.map((resume) => (
                    <li key={resume.id}>
                      <Link to={`/app/resumes/${resume.id}/build/heading`} className="flex items-center justify-between gap-4 rounded-xl px-2 py-3 hover:bg-slate-50">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100"><FileText className="h-4 w-4 text-slate-600" aria-hidden="true" /></div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{resume.name}</p>
                            <p className="text-xs text-muted-foreground">Edited {formatDate(resume.updatedAt)}</p>
                          </div>
                        </div>
                        <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-teal-700">Continue <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="rounded-2xl border border-dashed p-8 text-center">
                  <FilePenLine className="mx-auto h-6 w-6 text-teal-600" aria-hidden="true" />
                  <p className="mt-3 font-medium">No resumes yet</p>
                  <p className="mt-1 text-sm text-muted-foreground">Choose a template and dawn will guide you through each section.</p>
                  <Link to="/app/resumes/new" className={cn(buttonVariants({ size: "sm" }), "mt-4")}>Build your first resume</Link>
                </div>
              )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div><CardTitle>Recent analysis</CardTitle><CardDescription className="mt-1">Your latest resume-to-job comparisons.</CardDescription></div>
            <Link to="/app/analyses" className="text-sm font-medium text-teal-700 hover:underline">View all</Link>
          </CardHeader>
          <CardContent>
            {analyses.isLoading ? <p className="text-sm text-muted-foreground">Loading analysis history...</p> :
              analyses.isError ? (
                <div className="flex flex-col items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-6 text-center" role="alert">
                  <p className="text-sm text-red-700">Could not load recent analysis.</p>
                  <Button type="button" variant="outline" size="sm" disabled={analyses.isFetching} onClick={() => void analyses.refetch()}>
                    {analyses.isFetching ? "Retrying..." : "Retry"}
                  </Button>
                </div>
              ) : analyses.data?.length ? (
                <div className="divide-y">
                  {analyses.data.slice(0, 4).map((analysis) => (
                    <Link key={analysis.id} to={"/app/analyses/" + analysis.id} className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0 hover:bg-slate-50">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100"><Radar className="h-4 w-4 text-slate-600" /></div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{analysis.resumeId.slice(0, 10)} against {analysis.jobDescriptionId.slice(0, 10)}</p>
                          <p className="text-xs text-muted-foreground">{formatDate(analysis.createdAt)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge className={analysis.status === "COMPLETED" ? "border-teal-200 bg-teal-50 text-teal-700" : "border-slate-200 bg-slate-50 text-slate-600"}>{analysis.status.toLowerCase()}</Badge>
                        <span className="font-semibold">{analysis.overallScore ?? "—"}</span>
                        <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed p-8 text-center">
                  <Sparkles className="mx-auto h-6 w-6 text-teal-600" />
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
