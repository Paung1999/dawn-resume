import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, Check, CircleDashed, FileSearch, Lightbulb, RefreshCw, Sparkles, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { ResumeCheckFinding, ResumeCheckItem, ResumeCheckSection } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const sectionMeta: Array<{ key: "documentSynopsisJson" | "dataIdentificationJson" | "lexicalAnalysisJson" | "semanticAnalysisJson"; title: string; description: string }> = [
  { key: "documentSynopsisJson", title: "Document Synopsis", description: "The basic document signals an ATS can reliably read." },
  { key: "dataIdentificationJson", title: "Data Identification", description: "Contact details and resume sections detected in the extracted text." },
  { key: "lexicalAnalysisJson", title: "Lexical Analysis", description: "Language patterns that influence clarity, scanning, and credibility." },
  { key: "semanticAnalysisJson", title: "Semantic Analysis", description: "The meaning, skills, outcomes, and role context found in your resume." }
];

function scoreColor(score: number) {
  if (score >= 80) return "text-teal-700";
  if (score >= 60) return "text-amber-700";
  return "text-red-700";
}

function itemStatus(item: ResumeCheckItem) {
  if (item.status === "PASS") return <Check className="h-4 w-4 text-teal-600" />;
  if (item.status === "FAIL") return <X className="h-4 w-4 text-red-600" />;
  return <span className="text-sm font-semibold text-amber-600">!</span>;
}

function SectionCard({ title, description, section }: { title: string; description: string; section: ResumeCheckSection }) {
  return (
    <Card>
      <CardHeader className="border-b"><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start"><div><CardTitle>{title}</CardTitle><CardDescription className="mt-1">{description}</CardDescription></div><div className={`text-3xl font-semibold ${scoreColor(section.score)}`}>{section.score}<span className="ml-1 text-sm font-normal text-muted-foreground">/ 100</span></div></div></CardHeader>
      <CardContent className="divide-y p-0">
        {section.checks.map((item) => <div key={item.id} className="grid gap-3 px-5 py-4 sm:grid-cols-[minmax(150px,0.45fr)_minmax(0,1fr)] sm:px-6"><div className="flex items-start gap-3"><div className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-slate-50">{itemStatus(item)}</div><div><p className="text-sm font-medium">{item.label}</p><p className="mt-1 text-xs text-muted-foreground">{item.score}/100 · {item.status.toLowerCase()}</p></div></div><div><p className="text-sm leading-6 text-slate-700">{item.message}</p>{item.evidence.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{item.evidence.slice(0, 8).map((evidence) => <Badge key={evidence} className="border-indigo-200 bg-indigo-50 text-indigo-800">{evidence}</Badge>)}</div>}</div></div>)}
        {section.aiSummary && <div className="flex gap-3 bg-teal-50/60 px-5 py-4 text-sm leading-6 text-teal-950 sm:px-6"><Sparkles className="mt-1 h-4 w-4 shrink-0 text-teal-700" /><p>{section.aiSummary}</p></div>}
      </CardContent>
    </Card>
  );
}

function FindingCard({ finding }: { finding: ResumeCheckFinding }) {
  return <div className="rounded-2xl border p-5"><div className="flex items-start gap-3"><div className="mt-0.5 rounded-xl bg-amber-50 p-2"><Lightbulb className="h-4 w-4 text-amber-700" /></div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-medium">{finding.title}</h3><Badge className={finding.severity === "high" ? "border-red-200 bg-red-50 text-red-700" : finding.severity === "medium" ? "border-amber-200 bg-amber-50 text-amber-700" : "border-slate-200 bg-slate-50 text-slate-600"}>{finding.severity}</Badge><span className="text-xs text-muted-foreground">{finding.section}</span></div><p className="mt-2 text-sm leading-6 text-muted-foreground">{finding.explanation}</p><p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700"><strong>Try:</strong> {finding.suggestedAction}</p>{finding.evidence.length > 0 && <div className="mt-3 space-y-1 text-xs text-muted-foreground">{finding.evidence.slice(0, 3).map((evidence) => <p key={evidence.text}>“{evidence.text}”</p>)}</div>}</div></div></div>;
}

export function ResumeCheckReportPage() {
  const { resumeCheckId } = useParams();
  const queryClient = useQueryClient();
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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["resume-check", resumeCheckId] })
  });

  const cancel = useMutation({
    mutationFn: () => api.cancelResumeCheck(resumeCheckId!),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["resume-check", resumeCheckId] })
  });

  if (check.isLoading) return <div className="py-20 text-center text-sm text-muted-foreground">Loading your resume report...</div>;
  if (check.isError || !check.data) return <div className="py-20 text-center"><AlertTriangle className="mx-auto h-7 w-7 text-red-500" /><p className="mt-3 font-medium">This resume report could not be loaded.</p><Link to="/app/checker" className="mt-4 inline-block"><Button variant="outline">Back to Resume Checker</Button></Link></div>;

  const data = check.data;
  const isRunning = data.status === "QUEUED" || data.status === "PROCESSING";
  const recommendations = data.recommendationsJson ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><Link to="/app/checker" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-slate-950"><ArrowLeft className="h-4 w-4" /> Resume Checker</Link><p className="eyebrow mt-6">Resume health report</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">{isRunning ? "Your report is being prepared" : data.status === "FAILED" ? "The check needs attention" : "Your resume report"}</h1><p className="mt-2 text-muted-foreground">{data.resume?.name || "Uploaded resume"} · Started {formatDate(data.createdAt)}</p></div><Badge className={data.status === "COMPLETED" ? "w-fit border-teal-200 bg-teal-50 px-3 py-1.5 text-teal-700" : data.status === "FAILED" ? "w-fit border-red-200 bg-red-50 px-3 py-1.5 text-red-700" : "w-fit border-slate-200 bg-slate-50 px-3 py-1.5 text-slate-600"}>{data.status.toLowerCase()}</Badge></div>

      {isRunning ? <Card className="border-teal-200 bg-teal-50/50"><CardContent className="flex flex-col items-center justify-center py-24 text-center"><CircleDashed className="h-10 w-10 animate-spin text-teal-600" /><h2 className="mt-5 text-xl font-semibold">Reading the details</h2><p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">dawn is checking document structure, data identification, language, achievements, and skills. This page updates automatically.</p><Button className="mt-6" variant="outline" onClick={() => cancel.mutate()} disabled={data.status !== "QUEUED" || cancel.isPending}>{cancel.isPending ? "Cancelling..." : "Cancel check"}</Button></CardContent></Card> : data.status === "FAILED" ? <Card className="border-red-200 bg-red-50"><CardContent className="py-12 text-center"><AlertTriangle className="mx-auto h-8 w-8 text-red-500" /><h2 className="mt-4 text-xl font-semibold text-red-950">The analysis did not finish</h2><p className="mt-2 text-sm text-red-800/80">Error code: {data.errorCode || "RESUME_CHECK_FAILED"}. You can retry after checking your AI provider configuration.</p><Button className="mt-5" variant="outline" onClick={() => retry.mutate()} disabled={retry.isPending}><RefreshCw className="h-4 w-4" />{retry.isPending ? "Retrying..." : "Retry check"}</Button></CardContent></Card> : data.status === "CANCELLED" ? <Card><CardContent className="py-12 text-center"><p className="font-medium">This check was cancelled.</p><Link to="/app/checker" className="mt-5 inline-block"><Button variant="outline">Start another check</Button></Link></CardContent></Card> : <>
        <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]"><Card className="overflow-hidden border-slate-950 bg-slate-950 text-white"><CardContent className="flex h-full flex-col justify-between p-7"><div><p className="text-sm text-slate-400">Overall resume score</p><div className="mt-5 flex items-end gap-3"><span className="text-7xl font-semibold tracking-tight">{data.overallScore ?? "—"}</span><span className="pb-2 text-slate-400">/ 100</span></div><p className="mt-3 text-2xl font-medium text-teal-300">Grade {data.grade || "—"}</p></div><div className="mt-12 flex items-center gap-2 text-sm text-slate-300"><Sparkles className="h-4 w-4 text-teal-300" /> Deterministic signals + AI semantic review</div></CardContent></Card><Card><CardHeader><CardTitle>Report overview</CardTitle><CardDescription>Four independent lenses make up your score.</CardDescription></CardHeader><CardContent className="space-y-5">{sectionMeta.map(({ key, title }) => { const section = data[key]; return section ? <div key={key}><div className="mb-2 flex justify-between text-sm"><span>{title}</span><span className={`font-semibold ${scoreColor(section.score)}`}>{section.score}</span></div><div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-teal-500" style={{ width: `${section.score}%` }} /></div></div> : null; })}</CardContent></Card></div>

        <div className="space-y-6">{sectionMeta.map(({ key, title, description }) => { const section = data[key]; return section ? <SectionCard key={key} title={title} description={description} section={section} /> : null; })}</div>

        <Card><CardHeader><CardTitle>Prioritized recommendations</CardTitle><CardDescription>Use only suggestions that are truthful for your experience.</CardDescription></CardHeader><CardContent className="space-y-4">{recommendations.length ? recommendations.map((finding) => <FindingCard key={finding.id} finding={finding} />) : <div className="flex items-center gap-3 rounded-2xl bg-teal-50 p-4 text-sm text-teal-900"><Sparkles className="h-4 w-4" />No recommendations were returned for this report.</div>}</CardContent></Card>
      </>}

      <div className="flex flex-wrap gap-3"><Link to={`/app/checker?resumeId=${data.resumeId}`}><Button><FileSearch className="h-4 w-4" /> Check another resume</Button></Link><Link to={`/app/resumes/${data.resumeId}`}><Button variant="outline">Open resume</Button></Link></div>
    </div>
  );
}
