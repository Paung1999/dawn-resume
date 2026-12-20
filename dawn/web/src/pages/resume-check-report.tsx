import { useState } from "react";
import { usePageTitle } from "@/lib/use-page-title";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CircleAlert,
  CircleDashed,
  FileSearch,
  FileText,
  Lightbulb,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  X
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { api } from "@/lib/api";
import type { ResumeCheck, ResumeCheckFinding, ResumeCheckItem, ResumeCheckSection } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";
import { SCORE_BAR_FILL_CLASS, SCORE_BAR_TRACK_CLASS, scoreBarColor } from "@/lib/score-bars";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type SectionKey = "documentSynopsisJson" | "dataIdentificationJson" | "lexicalAnalysisJson" | "semanticAnalysisJson";

type SectionMeta = {
  key: SectionKey;
  title: string;
  technicalTitle: string;
  description: string;
  icon: LucideIcon;
};

const sectionMeta: SectionMeta[] = [
  {
    key: "documentSynopsisJson",
    title: "ATS Compatibility",
    technicalTitle: "Document Synopsis",
    description: "How reliably an applicant tracking system can read the document.",
    icon: ShieldCheck
  },
  {
    key: "dataIdentificationJson",
    title: "Resume Completeness",
    technicalTitle: "Data Identification",
    description: "Whether the contact details and core resume sections are present.",
    icon: FileText
  },
  {
    key: "lexicalAnalysisJson",
    title: "Writing Quality",
    technicalTitle: "Lexical Analysis",
    description: "Language patterns that affect clarity, scanning, and credibility.",
    icon: CheckCircle2
  },
  {
    key: "semanticAnalysisJson",
    title: "Career Impact",
    technicalTitle: "Semantic Analysis",
    description: "The role context, skills, outcomes, and evidence communicated by the resume.",
    icon: Target
  }
];

function scoreColor(score: number) {
  if (score >= 80) return "text-brand";
  if (score >= 60) return "text-warning";
  return "text-danger";
}

function scoreSurface(score: number) {
  if (score >= 80) return "border-brand-border bg-accent/70";
  if (score >= 60) return "border-warning-border bg-warning-soft/70";
  return "border-danger-border bg-danger-soft/70";
}

function clampScore(score: number) {
  return Math.max(0, Math.min(100, score));
}

function scoreInterpretation(score: number, improvementCount: number) {
  const count = improvementCount === 1 ? "1 improvement could make a big difference." : `${improvementCount} improvements could make a big difference.`;
  if (score >= 90) return improvementCount ? `Strong foundation — ${count}` : "Strong foundation — keep the evidence sharp and specific.";
  if (score >= 80) return improvementCount ? `Good foundation — ${count}` : "Good foundation — your resume is ready for a final polish.";
  if (score >= 60) return improvementCount ? `Promising foundation — ${count}` : "Promising foundation — a focused pass can make it more competitive.";
  return improvementCount ? `There are important gaps to address — ${count}` : "There are important gaps to address before you apply.";
}

function statusLabel(item: ResumeCheckItem) {
  if (item.status === "PASS") return "Detected";
  if (item.status === "FAIL") return "High priority";
  if (item.status === "WARNING") return "Needs attention";
  return "Not available";
}

function statusIcon(item: ResumeCheckItem) {
  if (item.status === "PASS") return <Check className="h-4 w-4 text-brand" />;
  if (item.status === "FAIL") return <X className="h-4 w-4 text-danger" />;
  if (item.status === "WARNING") return <CircleAlert className="h-4 w-4 text-warning" />;
  return <span className="text-sm font-semibold text-muted-foreground">—</span>;
}

function statusClasses(item: ResumeCheckItem) {
  if (item.status === "PASS") return "border-brand-border bg-accent/60 hover:border-brand/70 hover:bg-accent";
  if (item.status === "FAIL") return "border-danger-border bg-danger-soft/70 hover:border-danger/70 hover:bg-danger-soft";
  if (item.status === "WARNING") return "border-warning-border bg-warning-soft/60 hover:border-warning/70 hover:bg-warning-soft";
  return "border-border bg-surface-muted/70 hover:border-muted-foreground/70 hover:bg-surface-muted";
}

function severityClasses(severity: ResumeCheckFinding["severity"]) {
  if (severity === "high") return "border-danger-border bg-danger-soft text-danger";
  if (severity === "medium") return "border-warning-border bg-warning-soft text-warning";
  return "border-border bg-surface-muted text-muted-foreground";
}

function severityLabel(severity: ResumeCheckFinding["severity"]) {
  return severity.charAt(0).toUpperCase() + severity.slice(1);
}

function evidenceTexts(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === "string") return item;
      if (item && typeof item === "object" && "text" in item && typeof item.text === "string") return item.text;
      return null;
    })
    .filter((item): item is string => Boolean(item));
}

function metricNumber(section: ResumeCheckSection | null | undefined, key: string) {
  const value = section?.metrics?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function metricString(record: Record<string, unknown> | null | undefined, key: string) {
  const value = record?.[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function unique(items: string[]) {
  return [...new Set(items.map((item) => item.trim()).filter(Boolean))];
}

function sectionTarget(sectionName: string) {
  return sectionMeta.find((section) => section.technicalTitle === sectionName || section.title === sectionName)?.key ?? "semanticAnalysisJson";
}

function actionLabel(finding: ResumeCheckFinding) {
  const title = finding.title.toLowerCase();
  if (title.includes("achievement") || title.includes("result") || title.includes("bullet")) return "Review bullets";
  if (title.includes("word") || title.includes("language") || title.includes("pronoun") || title.includes("writing")) return "Improve wording";
  if (title.includes("email") || title.includes("phone") || title.includes("contact")) return "Fix contact section";
  if (title.includes("summary")) return "Strengthen summary";
  return "Review details";
}

function SectionCard({ meta, section }: { meta: SectionMeta; section: ResumeCheckSection }) {
  const Icon = meta.icon;
  return (
    <section id={`resume-section-${meta.key}`} className="glass overflow-hidden rounded-3xl border">
      <div className="flex flex-col justify-between gap-4 border-b border-border p-5 sm:flex-row sm:items-start sm:p-6">
        <div className="flex min-w-0 gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-surface-muted text-subtle">
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <p className="eyebrow">{meta.title}</p>
            <h2 className="mt-1 text-lg font-semibold tracking-tight text-foreground">{meta.description}</h2>
            <p className="mt-2 text-xs text-muted-foreground">Technical signal: {meta.technicalTitle}</p>
          </div>
        </div>
        <div className={`shrink-0 rounded-2xl border px-4 py-2 text-right ${scoreSurface(section.score)}`}>
          <div className={`text-2xl font-semibold ${scoreColor(section.score)}`}>{section.score}</div>
          <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">out of 100</div>
        </div>
      </div>
      <div className="space-y-2 p-4 sm:p-5">
        {section.checks.map((item) => (
          <div key={item.id} className={`rounded-2xl border p-4 transition duration-200 hover:shadow-lg hover:shadow-slate-900/[0.12] motion-safe:hover:-translate-y-0.5 ${statusClasses(item)}`}>
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-card/80 shadow-sm">{statusIcon(item)}</div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <p className="text-sm font-semibold text-foreground">{item.label}</p>
                  <span className="text-xs font-medium text-muted-foreground">{statusLabel(item)}</span>
                </div>
                <p className="mt-1.5 text-sm leading-6 text-subtle">{item.message}</p>
                {item.evidence.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {item.evidence.slice(0, 8).map((evidence) => (
                      <Badge key={evidence} className="border-card/80 bg-card/80 text-muted-foreground">{evidence}</Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
        {section.aiSummary && (
          <div className="flex gap-3 rounded-2xl border border-brand-border bg-accent/60 p-4 text-sm leading-6 text-accent-foreground">
            <Sparkles className="mt-1 h-4 w-4 shrink-0 text-brand" />
            <p>{section.aiSummary}</p>
          </div>
        )}
      </div>
    </section>
  );
}

function FindingCard({ finding, prominent = false }: { finding: ResumeCheckFinding; prominent?: boolean }) {
  const target = `#resume-section-${sectionTarget(finding.section)}`;
  return (
    <article className={`rounded-3xl border p-5 sm:p-6 ${prominent ? "glass" : "border-border bg-surface-muted/50"}`}>
      <div className="flex items-start gap-3">
        <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl ${finding.severity === "high" ? "bg-danger-soft text-danger" : finding.severity === "medium" ? "bg-warning-soft text-warning" : "bg-muted text-muted-foreground"}`}>
          {finding.severity === "high" ? <CircleAlert className="h-4 w-4" /> : <Lightbulb className="h-4 w-4" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className={severityClasses(finding.severity)}>{severityLabel(finding.severity)}</Badge>
            <span className="text-xs text-muted-foreground">{finding.section}</span>
          </div>
          <h3 className="mt-2 text-base font-semibold text-foreground">{finding.title}</h3>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{finding.explanation}</p>
          <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm leading-6 text-subtle"><span className="font-semibold text-foreground">Next step:</span> {finding.suggestedAction}</p>
            <a href={target} className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand hover:text-accent-foreground">
              {actionLabel(finding)} <ArrowRight className="h-4 w-4" />
            </a>
          </div>
          {finding.evidence.length > 0 && (
            <div className="mt-3 space-y-1 text-xs leading-5 text-muted-foreground">
              {finding.evidence.slice(0, prominent ? 3 : 2).map((evidence) => <p key={evidence.text}>“{evidence.text}”</p>)}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

function CommunicatesCard({ label, value, muted = false }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="rounded-2xl border border-border bg-surface-muted/60 p-4">
      <p className="eyebrow text-muted-foreground">{label}</p>
      <p className={`mt-2 text-sm leading-6 ${muted ? "text-muted-foreground" : "font-medium text-foreground"}`}>{value}</p>
    </div>
  );
}

function ResumeSnapshot({ data, semantic }: { data: ResumeCheck; semantic: ResumeCheckSection | null | undefined }) {
  const document = data.documentSynopsisJson;
  const hardSkills = unique([...evidenceTexts(semantic?.hardSkills), ...evidenceTexts(semantic?.metrics?.hardSkillEvidence)]);
  const softSkills = unique([...evidenceTexts(semantic?.softSkills), ...evidenceTexts(semantic?.metrics?.softSkillEvidence)]);
  const stats = [
    { label: "Pages", value: metricNumber(document, "pageCount") },
    { label: "Words", value: metricNumber(document, "wordCount") },
    { label: "Sections", value: metricNumber(document, "sectionCount") },
    { label: "Measured outcomes", value: metricNumber(semantic, "achievementCount") },
    { label: "Hard skills", value: hardSkills.length || metricNumber(semantic, "hardSkillEvidence") },
    { label: "Soft skills", value: softSkills.length || metricNumber(semantic, "softSkillEvidence") }
  ].filter((stat): stat is { label: string; value: number } => stat.value !== null && stat.value !== undefined);

  return (
    <section className="glass rounded-3xl border p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Resume snapshot</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-foreground">The facts behind your report</h2>
        </div>
        <p className="text-sm text-muted-foreground">Extracted signals, kept easy to scan.</p>
      </div>
      {stats.length ? (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-2xl bg-surface-muted px-3 py-4 text-center">
              <p className="text-2xl font-semibold tracking-tight text-foreground">{stat.value}</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{stat.label}</p>
            </div>
          ))}
        </div>
      ) : <p className="mt-5 text-sm text-muted-foreground">The report did not return snapshot metrics for this resume.</p>}
    </section>
  );
}

function WhatResumeCommunicates({ data, semantic, recommendations }: { data: ResumeCheck; semantic: ResumeCheckSection | null | undefined; recommendations: ResumeCheckFinding[] }) {
  const hardSkills = unique([...evidenceTexts(semantic?.hardSkills), ...evidenceTexts(semantic?.metrics?.hardSkillEvidence)]);
  const softSkills = unique([...evidenceTexts(semantic?.softSkills), ...evidenceTexts(semantic?.metrics?.softSkillEvidence)]);
  const coreStrengths = unique([...hardSkills, ...softSkills]);
  const primaryRole = metricString(data.aiMetadataJson, "primaryRole");
  const roleCheck = semantic?.checks.find((item) => item.id === "role-clarity");
  const missingEvidence = recommendations.find((finding) => finding.section === "Semantic Analysis" && finding.severity !== "low")?.explanation
    ?? semantic?.checks.find((item) => item.id === "measurable-achievements" && item.status !== "PASS")?.message;
  const positioning = semantic?.aiSummary ?? (softSkills.length ? softSkills.slice(0, 4).join(" · ") : roleCheck?.message ?? "No positioning summary was returned.");

  return (
    <section className="rounded-3xl border border-brand-border bg-accent/40 p-5 shadow-sm sm:p-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-card text-brand shadow-sm"><Sparkles className="h-5 w-5" /></div>
        <div>
          <p className="eyebrow text-accent-foreground">AI semantic review</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-foreground">What your resume communicates</h2>
          <p className="mt-1 text-sm text-muted-foreground">A hiring-oriented read of the evidence already present in the document.</p>
        </div>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <CommunicatesCard label="Primary role" value={primaryRole ?? "Not identified in this report"} muted={!primaryRole} />
        <CommunicatesCard label="Core strengths" value={coreStrengths.length ? coreStrengths.slice(0, 4).join(" · ") : "No strength evidence returned"} muted={!coreStrengths.length} />
        <CommunicatesCard label="Tools & skills" value={hardSkills.length ? hardSkills.slice(0, 6).join(" · ") : "No hard-skill evidence detected"} muted={!hardSkills.length} />
        <CommunicatesCard label="Positioning" value={positioning} muted={!semantic?.aiSummary && !softSkills.length && !roleCheck} />
      </div>
      <div className="mt-3 rounded-2xl border border-warning-border bg-warning-soft/70 p-4">
        <p className="eyebrow text-warning">Missing evidence</p>
        <p className="mt-1 text-sm leading-6 text-warning">{missingEvidence ?? "No high-priority missing evidence was reported."}</p>
      </div>
    </section>
  );
}

export function ResumeCheckReportPage() {
  usePageTitle("Resume check report");
  const { resumeCheckId } = useParams();
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState("");
  const check = useQuery({
    queryKey: ["resume-check", resumeCheckId],
    queryFn: () => api.getResumeCheck(resumeCheckId!),
    enabled: Boolean(resumeCheckId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "QUEUED" || status === "PROCESSING" ? 1500 : false;
    }
  });

  const retry = useMutation({
    mutationFn: () => api.retryResumeCheck(resumeCheckId!),
    onMutate: () => setActionError(""),
    onSuccess: () => {
      setActionError("");
      return queryClient.invalidateQueries({ queryKey: ["resume-check", resumeCheckId] });
    },
    onError: () => setActionError("Could not retry this resume check. Please try again.")
  });

  const cancel = useMutation({
    mutationFn: () => api.cancelResumeCheck(resumeCheckId!),
    onMutate: () => setActionError(""),
    onSuccess: () => {
      setActionError("");
      return queryClient.invalidateQueries({ queryKey: ["resume-check", resumeCheckId] });
    },
    onError: () => setActionError("Could not cancel this resume check. Please try again.")
  });

  if (check.isLoading) return <div className="py-20 text-center text-sm text-muted-foreground">Loading your resume report...</div>;
  if (check.isError || !check.data) return <div className="py-20 text-center"><AlertTriangle className="mx-auto h-7 w-7 text-danger" /><p className="mt-3 font-medium">This resume report could not be loaded.</p><Link to="/app/checker" className={cn(buttonVariants({ variant: "outline" }), "mt-4")}>Back to Resume Checker</Link></div>;

  const data = check.data;
  const isRunning = data.status === "QUEUED" || data.status === "PROCESSING";
  const recommendations = data.recommendationsJson ?? [];
  const topRecommendations = recommendations
    .map((finding, index) => ({ finding, index }))
    .sort((left, right) => ({ high: 0, medium: 1, low: 2 }[left.finding.severity] - { high: 0, medium: 1, low: 2 }[right.finding.severity]) || left.index - right.index)
    .slice(0, 3)
    .map(({ finding }) => finding);

  return (
    <div className="mx-auto max-w-6xl space-y-8 overflow-x-hidden pb-8">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <Link to="/app/checker" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Resume Checker</Link>
          <p className="eyebrow mt-6">Resume health report</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">{isRunning ? "Your report is being prepared" : data.status === "FAILED" ? "The check needs attention" : "Your resume report"}</h1>
          <p className="mt-2 text-muted-foreground">{data.resume?.name || "Uploaded resume"} · Started {formatDate(data.createdAt)}</p>
        </div>
        <Badge className={data.status === "COMPLETED" ? "w-fit border-brand-border bg-accent px-3 py-1.5 text-brand" : data.status === "FAILED" ? "w-fit border-danger-border bg-danger-soft px-3 py-1.5 text-danger" : "w-fit border-border bg-surface-muted px-3 py-1.5 text-muted-foreground"}>{data.status.toLowerCase()}</Badge>
      </div>

      {actionError && <div className="rounded-2xl border border-danger-border bg-danger-soft p-4 text-sm text-danger" role="alert">{actionError}</div>}

      {isRunning ? <Card className="border-brand-border bg-accent/50"><CardContent className="flex flex-col items-center justify-center py-24 text-center"><CircleDashed className="h-10 w-10 animate-spin text-brand" /><h2 className="mt-5 text-xl font-semibold">Reading the details</h2><p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">dawn is checking document structure, data identification, language, achievements, and skills. This page updates automatically.</p><Button className="mt-6" variant="outline" onClick={() => cancel.mutate()} disabled={data.status !== "QUEUED" || cancel.isPending}>{cancel.isPending ? "Cancelling..." : "Cancel check"}</Button></CardContent></Card> : data.status === "FAILED" ? <Card className="border-danger-border bg-danger-soft"><CardContent className="py-12 text-center"><AlertTriangle className="mx-auto h-8 w-8 text-danger" /><h2 className="mt-4 text-xl font-semibold text-danger">The analysis did not finish</h2><p className="mt-2 text-sm text-danger/80">Error code: {data.errorCode || "RESUME_CHECK_FAILED"}. You can retry after checking your AI provider configuration.</p><Button className="mt-5" variant="outline" onClick={() => retry.mutate()} disabled={retry.isPending}><RefreshCw className="h-4 w-4" />{retry.isPending ? "Retrying..." : "Retry check"}</Button></CardContent></Card> : data.status === "CANCELLED" ? <Card><CardContent className="py-12 text-center"><p className="font-medium">This check was cancelled.</p><Link to="/app/checker" className={cn(buttonVariants({ variant: "outline" }), "mt-5")}>Start another check</Link></CardContent></Card> : (() => {
        const sections = sectionMeta.map((meta) => ({ meta, section: data[meta.key] })).filter((item): item is { meta: SectionMeta; section: ResumeCheckSection } => Boolean(item.section));
        const semantic = data.semanticAnalysisJson;
        const score = data.overallScore ?? 0;
        const summary = scoreInterpretation(score, topRecommendations.length);

        return <>
          <section className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
            <Card className="overflow-hidden border-slate-950 bg-slate-950 text-white dark:border-brand-border shadow-sm">
              <CardContent className="flex h-full flex-col justify-between p-6 sm:p-8">
                <div>
                  <p className="eyebrow text-teal-300">Resume health</p>
                  <div className="mt-5 flex items-end gap-3"><span className="text-7xl font-semibold tracking-tight">{data.overallScore ?? "—"}</span><span className="pb-2 text-slate-400">/ 100</span></div>
                  <p className="mt-2 text-2xl font-medium text-teal-300">Grade {data.grade || "—"}</p>
                  <p className="mt-4 max-w-sm text-base leading-7 text-slate-200">{summary}</p>
                </div>
                <div className="mt-10 flex items-center gap-2 text-sm text-slate-300"><Sparkles className="h-4 w-4 text-teal-300" /> Analyzed using document signals + AI semantic review</div>
              </CardContent>
            </Card>
            <Card className="shadow-sm">
              <CardHeader><CardTitle>Report overview</CardTitle><CardDescription>Four hiring-relevant lenses make up your score.</CardDescription></CardHeader>
              <CardContent className="space-y-5">
                {sections.map(({ meta, section }) => <div key={meta.key}><div className="mb-2 flex justify-between gap-3 text-sm"><span className="font-medium text-subtle">{meta.title}</span><span className={`font-semibold ${scoreColor(section.score)}`}>{section.score}</span></div><div className={SCORE_BAR_TRACK_CLASS}><div className={`${SCORE_BAR_FILL_CLASS} ${scoreBarColor(section.score)} transition-[width]`} style={{ width: `${clampScore(section.score)}%` }} /></div></div>)}
              </CardContent>
            </Card>
          </section>

          <section className="rounded-3xl border border-border bg-surface-muted/70 p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end"><div><p className="eyebrow text-subtle">Fix these first</p><h2 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">The changes most likely to improve your next application</h2></div><p className="text-sm text-muted-foreground">Prioritized from the checker’s findings.</p></div>
            <div className="mt-5 grid gap-4 lg:grid-cols-3">{topRecommendations.length ? topRecommendations.map((finding) => <FindingCard key={finding.id} finding={finding} prominent />) : <div className="rounded-3xl border border-brand-border bg-accent p-5 text-sm text-accent-foreground lg:col-span-3"><div className="flex items-center gap-2 font-medium"><CheckCircle2 className="h-4 w-4" /> No high-priority changes were returned for this report.</div></div>}</div>
          </section>

          <ResumeSnapshot data={data} semantic={semantic} />

          <WhatResumeCommunicates data={data} semantic={semantic} recommendations={recommendations} />

          <section id="resume-analysis" className="space-y-4">
            <div><p className="eyebrow">Detailed analysis</p><h2 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">The evidence behind your score</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Category scores stay prominent; each check below shows the evidence and the next signal to review.</p></div>
            <div className="space-y-4">{sections.map(({ meta, section }) => <SectionCard key={meta.key} meta={meta} section={section} />)}</div>
          </section>

          {recommendations.length > topRecommendations.length && <section className="glass rounded-3xl border p-5 sm:p-6"><div className="flex items-center gap-3"><div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-surface-muted text-subtle"><Lightbulb className="h-4 w-4" /></div><div><p className="eyebrow">More opportunities</p><h2 className="mt-1 text-xl font-semibold tracking-tight">Additional findings from the review</h2></div></div><div className="mt-5 space-y-3">{recommendations.filter((finding) => !topRecommendations.some((top) => top.id === finding.id)).map((finding) => <FindingCard key={finding.id} finding={finding} />)}</div></section>}

          <section className="glass rounded-3xl border p-5 sm:p-7">
            <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center"><div><p className="eyebrow">Before you apply</p><h2 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">{topRecommendations.length ? score >= 80 ? `Your resume is in good shape, but ${topRecommendations.length} ${topRecommendations.length === 1 ? "improvement is" : "improvements are"} recommended.` : score >= 60 ? `Your resume has a workable foundation, with ${topRecommendations.length} ${topRecommendations.length === 1 ? "improvement" : "improvements"} recommended before you apply.` : `Address these ${topRecommendations.length} ${topRecommendations.length === 1 ? "improvement" : "improvements"} before you apply.` : score >= 80 ? "Your resume is in good shape. No urgent changes were identified." : "No urgent recommendations were returned for this report."}</h2><div className="mt-4 space-y-2">{topRecommendations.length ? topRecommendations.map((finding) => <div key={finding.id} className="flex items-start gap-2 text-sm text-muted-foreground"><Check className="mt-0.5 h-4 w-4 shrink-0 text-brand" /><span>{finding.title}</span></div>) : <p className="text-sm text-muted-foreground">Keep your evidence specific and tailored to the role you want next.</p>}</div></div><div className="flex flex-col gap-3 sm:flex-row lg:flex-col"><Link to={`/app/checker?resumeId=${data.resumeId}`} className={cn(buttonVariants({ variant: "outline" }), "w-full sm:w-auto lg:w-full")}><FileSearch className="h-4 w-4" /> Check another resume</Link></div></div>
          </section>
        </>;
      })()}
    </div>
  );
}
