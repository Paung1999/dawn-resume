import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { usePageTitle } from "@/lib/use-page-title";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertTriangle, ArrowRight, CheckCircle2, Eye, FileSearch, FileText, FileUp, Loader2, Sparkles } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { ResumeDocumentPreview } from "@/components/resume-document-preview";
import { EditInBuilderLink } from "@/components/edit-in-builder-link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function ResumeCheckerPage() {
  usePageTitle("Resume Checker");
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const initializedFromParams = useRef(false);
  const requestedResumeId = params.get("resumeId") || "";
  const [resumeId, setResumeId] = useState("");
  const [error, setError] = useState("");

  const resumes = useQuery({ queryKey: ["resumes"], queryFn: api.listResumes });
  const uploadedResumes = resumes.data?.filter((resume) => resume.sourceType === "IMPORTED") || [];

  useEffect(() => {
    if (!resumes.data || initializedFromParams.current) return;
    initializedFromParams.current = true;
    const requestedResume = resumes.data.find((resume) => resume.id === requestedResumeId);
    if (requestedResume?.sourceType === "IMPORTED") {
      setResumeId(requestedResume.id);
    }
  }, [requestedResumeId, resumes.data]);

  const preview = useQuery({
    queryKey: ["resume-preview", resumeId],
    queryFn: () => api.getResumePreview(resumeId),
    enabled: Boolean(resumeId)
  });

  const upload = useMutation({
    mutationFn: (file: File) => api.uploadResume(file),
    onSuccess: async (result) => {
      setResumeId(result.resume.id);
      setError("");
      await queryClient.invalidateQueries({ queryKey: ["resumes"] });
      await queryClient.invalidateQueries({ queryKey: ["resume-preview", result.resume.id] });
    },
    onError: (caught) => setError(caught instanceof ApiError ? caught.message : "Could not upload this resume.")
  });

  const createCheck = useMutation({
    mutationFn: () => api.createResumeCheck(resumeId),
    onSuccess: (check) => navigate(`/app/checker/${check.id}`),
    onError: (caught) => setError(caught instanceof ApiError ? caught.message : "Could not start the resume check.")
  });

  const selectedResume = uploadedResumes.find((resume) => resume.id === resumeId);
  const canStart = Boolean(resumeId && preview.data?.preview.text.trim() && !createCheck.isPending);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    upload.mutate(file);
    event.target.value = "";
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <p className="eyebrow">Resume Checker</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">See how healthy your resume is.</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">Upload a resume and dawn will inspect its document structure, detectable data, language, achievements, and skills. No job description is required.</p>
        </div>
        <Link to="/app/check" className="inline-flex items-center gap-2 text-sm text-brand hover:underline">Need a job match instead? <ArrowRight className="h-4 w-4" /></Link>
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.82fr_1.18fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground"><FileSearch className="h-5 w-5" /></div><div><CardTitle>1. Choose a resume</CardTitle><CardDescription>Upload PDF, DOCX, or TXT, or select a saved upload.</CardDescription></div></div>
            </CardHeader>
            <CardContent className="space-y-4">
              <input ref={fileInputRef} className="hidden" type="file" accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" onChange={handleFileChange} />
              <button type="button" onClick={() => fileInputRef.current?.click()} disabled={upload.isPending} className="group w-full rounded-2xl border-2 border-dashed border-border bg-surface-muted p-5 text-left transition hover:border-brand-border hover:bg-accent/40 disabled:cursor-wait">
                <div className="flex items-center gap-3"><div className="rounded-xl bg-card p-2.5 shadow-sm"><FileUp className="h-5 w-5 text-brand" /></div><div className="min-w-0 flex-1"><p className="font-medium">{upload.isPending ? "Reading your resume..." : "Upload an existing resume"}</p><p className="mt-1 text-xs text-muted-foreground">Maximum 10 MB · PDF, DOCX, TXT</p></div>{upload.isPending ? <Loader2 className="h-5 w-5 animate-spin text-brand" /> : <ArrowRight className="h-5 w-5 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-brand" />}</div>
              </button>
              <div className="relative flex items-center gap-3 py-1 text-xs text-muted-foreground"><div className="h-px flex-1 bg-border" /><span>or use a saved upload</span><div className="h-px flex-1 bg-border" /></div>
              <select aria-label="Saved uploaded resumes" className="flex h-11 w-full rounded-xl border border-input bg-field px-3 text-sm outline-none focus:ring-2 focus:ring-ring" value={resumeId} onChange={(event) => { setResumeId(event.target.value); setError(""); }}><option value="">Choose an uploaded resume</option>{uploadedResumes.map((resume) => <option key={resume.id} value={resume.id}>{resume.name} · uploaded</option>)}</select>
              {uploadedResumes.length === 0 && <p className="text-xs leading-5 text-muted-foreground">No uploaded resumes are saved yet. Upload an existing resume above to use it here.</p>}
              {selectedResume && <div className="flex items-start gap-3 rounded-xl bg-accent p-3 text-sm text-accent-foreground"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" /><div><p className="font-medium">{selectedResume.name} is ready</p><p className="mt-0.5 text-xs text-accent-foreground/75">The original resume will remain unchanged.</p></div></div>}
            </CardContent>
          </Card>

          <Card className="border-brand-border bg-accent/50">
            <CardHeader><CardTitle className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-brand" /> What will be checked?</CardTitle><CardDescription>Deterministic document signals are combined with AI-assisted semantic review.</CardDescription></CardHeader>
            <CardContent className="grid gap-3 text-sm sm:grid-cols-2"><div className="rounded-xl bg-card/75 p-3"><p className="font-medium">Document synopsis</p><p className="mt-1 text-xs leading-5 text-muted-foreground">File type, page count, word count, readability, and parser warnings.</p></div><div className="rounded-xl bg-card/75 p-3"><p className="font-medium">Data identification</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Contact details and core resume sections that ATS tools can detect.</p></div><div className="rounded-xl bg-card/75 p-3"><p className="font-medium">Lexical analysis</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Pronouns, action language, quantified results, vocabulary, and reading level.</p></div><div className="rounded-xl bg-card/75 p-3"><p className="font-medium">Semantic analysis</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Achievements, hard skills, soft skills, and role clarity with evidence.</p></div></CardContent>
          </Card>
        </div>

        <Card className="min-h-[620px] overflow-hidden">
          <CardHeader className="border-b bg-card/80"><div className="flex items-start justify-between gap-4"><div><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-brand"><Eye className="h-4 w-4" /> Resume preview</div><CardTitle className="mt-3">{preview.data?.resume.name || "Your resume appears here"}</CardTitle><CardDescription className="mt-1">{preview.data?.file ? `${preview.data.file.format} · ${formatBytes(preview.data.file.sizeBytes)}${preview.data.file.pageCount ? ` · ${preview.data.file.pageCount} pages` : ""}${preview.data.file.format === "PDF" ? " · original layout" : ""}` : "Upload or choose a resume to review its readable content."}</CardDescription></div>{preview.data?.file && <div className="flex shrink-0 flex-col items-end gap-2"><span className="rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground">{preview.data.file.extractionStatus.toLowerCase()}</span>{preview.data.resume.sourceType === "IMPORTED" && <EditInBuilderLink resumeId={preview.data.resume.id} />}</div>}</div></CardHeader>
          <CardContent className="p-0">
            {!resumeId ? <div className="flex min-h-[500px] flex-col items-center justify-center px-8 text-center"><div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-muted"><FileText className="h-7 w-7 text-muted-foreground" /></div><h2 className="mt-5 text-xl font-semibold">Review before you check</h2><p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">dawn will show the original document when the format supports visual preview, plus the text it can read before analysis begins.</p></div> : preview.isLoading ? <div className="flex min-h-[500px] flex-col items-center justify-center text-center"><Loader2 className="h-8 w-8 animate-spin text-brand" /><p className="mt-4 text-sm text-muted-foreground">Preparing your preview...</p></div> : preview.isError || !preview.data ? <div className="flex min-h-[500px] flex-col items-center justify-center px-8 text-center"><AlertTriangle className="h-8 w-8 text-danger" /><p className="mt-4 font-medium">Preview unavailable</p><p className="mt-1 text-sm text-muted-foreground">Try selecting the resume again or upload a new file.</p></div> : <ResumeDocumentPreview resumeId={resumeId} data={preview.data} />}
          </CardContent>
        </Card>
      </div>

      {error && <div className="flex items-start gap-3 rounded-2xl border border-danger-border bg-danger-soft p-4 text-sm text-danger"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><p>{error}</p></div>}

      <Card className="border-slate-950 bg-slate-950 text-white dark:border-brand-border"><CardContent className="flex flex-col justify-between gap-5 p-6 sm:flex-row sm:items-center sm:p-7"><div><p className="text-sm font-medium text-teal-300">2. Run the resume check</p><p className="mt-1 text-sm text-slate-300">You’ll receive one overall grade plus four detailed analysis sections.</p></div><Button size="lg" className="shrink-0 bg-teal-300 text-slate-950 hover:bg-teal-200" disabled={!canStart} onClick={() => { setError(""); createCheck.mutate(); }}>{createCheck.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Starting check...</> : <>Analyze my resume <ArrowRight className="h-4 w-4" /></>}</Button></CardContent></Card>
    </div>
  );
}
