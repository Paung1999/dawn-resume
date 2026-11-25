import { Link } from "react-router-dom";
import { usePageTitle } from "@/lib/use-page-title";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Radar } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { formatDate, scoreLabel } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function AnalysesPage() {
  usePageTitle("Analysis history");
  const { user } = useAuth();
  const analyses = useQuery({ queryKey: ["analyses", user?.id], queryFn: () => api.listAnalyses() });

  return (
    <div className="space-y-8">
      <div><p className="eyebrow">Signals over time</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Analysis history</h1><p className="mt-2 text-muted-foreground">See how each revision changes the match between your resume and the role.</p></div>
      <Card>
        <CardHeader><CardTitle>All checks</CardTitle><CardDescription>Every result is tied to a specific resume version and job description.</CardDescription></CardHeader>
        <CardContent>
          {analyses.isLoading ? <p className="text-sm text-muted-foreground">Loading analysis history...</p> :
            analyses.isError ? (
              <div className="flex flex-col items-center gap-3 py-12 text-center" role="alert">
                <p className="text-sm text-danger">Could not load analysis history.</p>
                <Button type="button" variant="outline" size="sm" disabled={analyses.isFetching} onClick={() => void analyses.refetch()}>
                  {analyses.isFetching ? "Retrying..." : "Retry"}
                </Button>
              </div>
            ) : analyses.data?.length ? (
              <div className="divide-y">
                {analyses.data.map((analysis) => (
                  <Link key={analysis.id} to={"/app/analyses/" + analysis.id} className="flex flex-col gap-4 py-5 transition first:pt-0 last:pb-0 hover:bg-surface-muted sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted"><Radar className="h-4 w-4 text-muted-foreground" /></div>
                      <div className="min-w-0"><p className="font-medium">{analysis.jobDescription ? `${analysis.jobDescription.title}${analysis.jobDescription.company ? ` at ${analysis.jobDescription.company}` : ""}` : "Job check"}</p><p className="text-sm text-muted-foreground">{analysis.resume?.name ?? "Resume"}{analysis.resumeVersion ? ` · version ${analysis.resumeVersion.versionNumber}` : ""} · {formatDate(analysis.createdAt)} · {scoreLabel(analysis.overallScore)}</p></div>
                    </div>
                    <div className="flex items-center gap-3 pl-13 sm:pl-0"><Badge className={analysis.status === "COMPLETED" ? "border-brand-border bg-accent text-brand" : analysis.status === "FAILED" ? "border-danger-border bg-danger-soft text-danger" : "border-border bg-surface-muted text-muted-foreground"}>{analysis.status.toLowerCase()}</Badge><span className="font-semibold">{analysis.overallScore ?? "—"}</span><ArrowUpRight className="h-4 w-4 text-muted-foreground" /></div>
                  </Link>
                ))}
              </div>
            ) : <div className="py-12 text-center text-sm text-muted-foreground">No analyses yet. Start your first check from the dashboard.</div>}
        </CardContent>
      </Card>
    </div>
  );
}

