import { issueStepTitles } from "@/components/builder-finalize-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { BuilderContent, BuilderResumeIssue } from "@/lib/types";
import { cn } from "@/lib/utils";

type BuilderFinalizeIssuesProps = {
  issues: BuilderResumeIssue[];
  issueErrorCount: number;
  validationPending: boolean;
  validationError: string | null;
  content: BuilderContent;
  onValidateNow: (content: BuilderContent) => Promise<BuilderResumeIssue[]>;
  onFocusIssue: (issue: BuilderResumeIssue) => void;
};

export function BuilderFinalizeIssues({ issues, issueErrorCount, validationPending, validationError, content, onValidateNow, onFocusIssue }: BuilderFinalizeIssuesProps) {
  const issueGroups = (Object.keys(issueStepTitles) as Array<keyof typeof issueStepTitles>).map((step) => ({
    step,
    title: issueStepTitles[step],
    issues: issues.filter((issue) => issue.location.step === step)
  })).filter((group) => group.issues.length > 0);

  return (
    <Card className={cn("mb-6 border", issueErrorCount ? "border-danger-border bg-danger-soft/40" : "border-border")}>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><CardTitle className="text-base">Issues</CardTitle><CardDescription>{validationPending ? "Checking the current draft…" : validationError ? "The draft could not be reviewed. Retry before exporting." : issueErrorCount ? `${issueErrorCount} issues need attention before export.` : issues.length ? "Warnings are shown for review; they do not block export." : "No content issues found."}</CardDescription></div>
          <Badge className={cn("border", validationPending ? "border-border bg-card text-muted-foreground" : validationError ? "border-danger-border bg-danger-soft text-danger" : issueErrorCount ? "border-danger-border bg-danger-soft text-danger" : "border-brand-border bg-accent text-accent-foreground")}>{validationPending ? "Checking…" : validationError ? "Review unavailable" : issueErrorCount ? `${issueErrorCount} issues to fix` : "Ready to export"}</Badge>
        </div>
      </CardHeader>
      {validationError && <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-0"><p className="rounded-xl border border-warning-border bg-warning-soft p-3 text-sm text-warning" role="alert">{validationError}</p><Button type="button" variant="outline" disabled={validationPending} onClick={() => { void onValidateNow(content).catch(() => undefined); }}>Retry content review</Button></CardContent>}
      {issueGroups.length > 0 && <CardContent className="grid gap-5 pt-0 md:grid-cols-2">
        {issueGroups.map((group) => <section key={group.step} aria-labelledby={`resume-issues-${group.step}`} className="space-y-2">
          <h3 id={`resume-issues-${group.step}`} className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">{group.title}</h3>
          <ul className="space-y-2">{group.issues.map((issue) => <li key={issue.id}><button type="button" onClick={() => onFocusIssue(issue)} className="flex w-full items-start gap-2 rounded-lg border border-border bg-card p-3 text-left text-sm leading-5 text-subtle hover:border-ring hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Badge className={cn("mt-0.5 shrink-0 border", issue.severity === "error" ? "border-danger-border bg-danger-soft text-danger" : "border-warning-border bg-warning-soft text-warning")}>{issue.severity}</Badge><span className="flex-1">{issue.message}<span className="mt-1 block text-xs font-medium text-accent-foreground">Go to {group.title.toLowerCase()} field</span></span></button></li>)}</ul>
        </section>)}
      </CardContent>}
    </Card>
  );
}
