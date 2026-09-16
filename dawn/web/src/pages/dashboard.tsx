import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, FileText, Plus, Radar, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { formatDate, scoreLabel } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";

export function DashboardPage() {
  const { user } = useAuth();
  const resumes = useQuery({ queryKey: ["resumes"], queryFn: api.listResumes });
  const analyses = useQuery({ queryKey: ["analyses"], queryFn: api.listAnalyses });

  const latest = analyses.data?.[0];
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
          <Link to="/app/resumes/new"><Button><Plus className="h-4 w-4" /> New resume</Button></Link>
          <Link to="/app/check"><Button variant="outline"><Radar className="h-4 w-4" /> Run a check</Button></Link>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-3"><CardDescription>Resume versions</CardDescription><CardTitle className="metric-number">{resumes.data?.length ?? "—"}</CardTitle></CardHeader>
          <CardContent><p className="text-sm text-muted-foreground">Keep one focused version per target role.</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3"><CardDescription>Checks completed</CardDescription><CardTitle className="metric-number">{analyses.isLoading ? "—" : completed}</CardTitle></CardHeader>
          <CardContent><p className="text-sm text-muted-foreground">Each check combines ATS signals with AI review.</p></CardContent>
        </Card>
        <Card className="border-teal-200 bg-teal-50/60">
          <CardHeader className="pb-3"><CardDescription>Latest score</CardDescription><CardTitle className="metric-number text-teal-950">{latest?.overallScore ?? "—"}</CardTitle></CardHeader>
          <CardContent><p className="text-sm text-teal-900/70">{latest ? scoreLabel(latest.overallScore) : "Run your first check to see a score."}</p></CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div><CardTitle>Recent analysis</CardTitle><CardDescription className="mt-1">Your latest resume-to-job comparisons.</CardDescription></div>
            <Link to="/app/analyses" className="text-sm font-medium text-teal-700 hover:underline">View all</Link>
          </CardHeader>
          <CardContent>
            {analyses.isLoading ? <p className="text-sm text-muted-foreground">Loading analysis history...</p> :
              analyses.data?.length ? (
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
                  <p className="mt-1 text-sm text-muted-foreground">Create a resume and compare it with a job description.</p>
                  <Link to="/app/check" className="mt-4 inline-block"><Button size="sm">Start a check</Button></Link>
                </div>
              )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Resume library</CardTitle><CardDescription>Versions you can tailor and check.</CardDescription></CardHeader>
          <CardContent>
            {resumes.data?.length ? (
              <div className="space-y-3">
                {resumes.data.slice(0, 5).map((resume) => (
                  <Link key={resume.id} to={"/app/resumes/" + resume.id} className="flex items-center gap-3 rounded-xl border p-3 transition hover:border-teal-300 hover:bg-teal-50/40">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100"><FileText className="h-4 w-4 text-slate-600" /></div>
                    <div className="min-w-0"><div className="flex items-center gap-2"><p className="truncate text-sm font-medium">{resume.name}</p><span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-teal-700">{resume.sourceType === "IMPORTED" ? "Uploaded" : "Builder"}</span></div><p className="text-xs text-muted-foreground">Updated {formatDate(resume.updatedAt)}</p></div>
                  </Link>
                ))}
              </div>
            ) : <p className="text-sm text-muted-foreground">No resumes yet.</p>}
            <Link to="/app/resumes" className="mt-5 block"><Button variant="outline" className="w-full">Open resume library</Button></Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
