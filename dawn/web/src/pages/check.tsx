import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { usePageTitle } from "@/lib/use-page-title";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  Eye,
  FileText,
  FileUp,
  Loader2,
  Sparkles
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { ResumeDocumentPreview } from "@/components/resume-document-preview";
import { EditInBuilderLink } from "@/components/edit-in-builder-link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function CheckPage() {
  usePageTitle("ATS Checker");
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [resumeId, setResumeId] = useState(params.get("resumeId") || "");
  const [jobId, setJobId] = useState(params.get("jobId") || "");
  const [jobMode, setJobMode] = useState<"saved" | "new">("saved");
  const [jobTitle, setJobTitle] = useState("");
  const [jobCompany, setJobCompany] = useState("");
  const [jobText, setJobText] = useState("");
  const [error, setError] = useState("");

  const resumes = useQuery({ queryKey: ["resumes"], queryFn: api.listResumes });
  const builderResumes = useQuery({ queryKey: ["builder-resumes"], queryFn: api.listBuilderResumes });
  const jobs = useQuery({ queryKey: ["jobs"], queryFn: api.listJobs });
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

  const createJob = useMutation({
    mutationFn: () => api.createJob({ title: jobTitle, company: jobCompany || undefined, sourceText: jobText }),
    onSuccess: async (job) => {
      setJobId(job.id);
      setJobMode("saved");
      setError("");
      await queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: (caught) => setError(caught instanceof ApiError ? caught.message : "Could not save this job description.")
  });

  const createAnalysis = useMutation({
    mutationFn: () => api.createAnalysis(resumeId, jobId),
    onSuccess: (analysis) => navigate(`/app/analyses/${analysis.id}`),
    onError: (caught) => setError(caught instanceof ApiError ? caught.message : "Could not start the analysis.")
  });

  const selectedResume = [...(resumes.data ?? []), ...(builderResumes.data ?? [])].find((resume) => resume.id === resumeId);
  const selectedJob = jobs.data?.find((job) => job.id === jobId);
  const canAnalyze = Boolean(resumeId && jobId && preview.data?.preview.text && !createAnalysis.isPending);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    upload.mutate(file);
    event.target.value = "";
  }

  function handleCreateJob(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    createJob.mutate();
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <p className="eyebrow">ATS Checker</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Upload first. Understand before you improve.</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">Upload an existing resume, review what dawn can read, then compare it with a real job description. Your original file stays unchanged.</p>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-brand-border bg-accent px-3 py-2 text-xs font-medium text-accent-foreground"><Sparkles className="h-4 w-4" /> AI + deterministic ATS signals</div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.82fr_1.18fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground"><FileUp className="h-5 w-5" /></div><div><CardTitle>1. Choose a resume</CardTitle><CardDescription>Upload PDF, DOCX, or TXT, or select a saved resume.</CardDescription></div></div>
            </CardHeader>
            <CardContent className="space-y-4">
              <input ref={fileInputRef} className="hidden" type="file" accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" onChange={handleFileChange} />
              <button type="button" onClick={() => fileInputRef.current?.click()} disabled={upload.isPending} className="group w-full rounded-2xl border-2 border-dashed border-border bg-surface-muted p-5 text-left transition hover:border-brand-border hover:bg-accent/40 disabled:cursor-wait">
                <div className="flex items-center gap-3"><div className="rounded-xl bg-card p-2.5 shadow-sm"><FileText className="h-5 w-5 text-brand" /></div><div className="min-w-0 flex-1"><p className="font-medium">{upload.isPending ? "Reading your resume..." : "Upload an existing resume"}</p><p className="mt-1 text-xs text-muted-foreground">Maximum 10 MB · PDF, DOCX, TXT</p></div>{upload.isPending ? <Loader2 className="h-5 w-5 animate-spin text-brand" /> : <ArrowRight className="h-5 w-5 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-brand" />}</div>
              </button>

              <div className="relative flex items-center gap-3 py-1 text-xs text-muted-foreground"><div className="h-px flex-1 bg-border" /><span>or choose a saved resume</span><div className="h-px flex-1 bg-border" /></div>
              <div className="space-y-2"><Label htmlFor="check-resume">Saved resumes</Label><select id="check-resume" className="flex h-11 w-full rounded-xl border border-input bg-field px-3 text-sm outline-none focus:ring-2 focus:ring-ring" value={resumeId} onChange={(event) => { setResumeId(event.target.value); setError(""); }}><option value="">Choose a resume</option>{resumes.data?.length ? <optgroup label="Uploaded">{resumes.data.map((resume) => <option key={resume.id} value={resume.id}>{resume.name}</option>)}</optgroup> : null}{builderResumes.data?.length ? <optgroup label="Built in dawn">{builderResumes.data.map((resume) => <option key={resume.id} value={resume.id}>{resume.name}</option>)}</optgroup> : null}</select></div>
              {selectedResume && <div className="flex items-start gap-3 rounded-xl bg-accent p-3 text-sm text-accent-foreground"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" /><div><p className="font-medium">{selectedResume.name} is ready</p><p className="mt-0.5 text-xs text-accent-foreground/75">{selectedResume.sourceType === "BUILDER" ? "dawn saves a version of this resume as it is checked" : "Original upload preserved"}</p></div></div>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-warning-soft text-warning"><BriefcaseBusiness className="h-5 w-5" /></div><div><CardTitle>2. Add the target role</CardTitle><CardDescription>Use a saved job or paste a new description.</CardDescription></div></div></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-1"><button type="button" className={cn("rounded-lg px-3 py-2 text-sm font-medium transition", jobMode === "saved" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")} onClick={() => setJobMode("saved")}>Saved jobs</button><button type="button" className={cn("rounded-lg px-3 py-2 text-sm font-medium transition", jobMode === "new" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")} onClick={() => setJobMode("new")}>Paste a job</button></div>
              {jobMode === "saved" ? <div className="space-y-2"><Label htmlFor="check-job">Job description</Label><select id="check-job" className="flex h-11 w-full rounded-xl border border-input bg-field px-3 text-sm outline-none focus:ring-2 focus:ring-ring" value={jobId} onChange={(event) => { setJobId(event.target.value); setError(""); }}><option value="">Choose a saved job</option>{jobs.data?.map((job) => <option key={job.id} value={job.id}>{job.title}{job.company ? ` · ${job.company}` : ""}</option>)}</select>{selectedJob && <p className="text-xs text-muted-foreground">{selectedJob.sourceText.length.toLocaleString()} characters saved for comparison.</p>}</div> : <form className="space-y-4" onSubmit={handleCreateJob}><div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="new-job-title">Role title</Label><Input id="new-job-title" value={jobTitle} onChange={(event) => setJobTitle(event.target.value)} placeholder="Senior product engineer" required /></div><div className="space-y-2"><Label htmlFor="new-job-company">Company <span className="text-muted-foreground">(optional)</span></Label><Input id="new-job-company" value={jobCompany} onChange={(event) => setJobCompany(event.target.value)} placeholder="Bright Pixel" /></div></div><div className="space-y-2"><Label htmlFor="new-job-description">Job description</Label><Textarea id="new-job-description" value={jobText} onChange={(event) => setJobText(event.target.value)} placeholder="Paste the responsibilities, qualifications, and skills..." minLength={30} required /><p className="text-xs text-muted-foreground">A complete description produces a more useful comparison.</p></div><Button type="submit" variant="outline" disabled={createJob.isPending || jobText.trim().length < 30}>{createJob.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving job...</> : <>Save job description <ArrowRight className="h-4 w-4" /></>}</Button></form>}
            </CardContent>
          </Card>
        </div>

        <Card className="min-h-[620px] overflow-hidden">
          <CardHeader className="border-b bg-card/80"><div className="flex items-start justify-between gap-4"><div><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-brand"><Eye className="h-4 w-4" /> Resume preview</div><CardTitle className="mt-3">{preview.data?.resume.name || "Your resume appears here"}</CardTitle><CardDescription className="mt-1">{preview.data?.file ? `${preview.data.file.format} · ${formatBytes(preview.data.file.sizeBytes)}${preview.data.file.pageCount ? ` · ${preview.data.file.pageCount} pages` : ""}` : preview.data ? "Built in dawn" : "Upload or choose a resume to review its readable content."}</CardDescription></div>{preview.data?.file && <div className="flex shrink-0 flex-col items-end gap-2"><span className="rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground">{preview.data.file.extractionStatus.toLowerCase()}</span>{preview.data.resume.sourceType === "IMPORTED" && <EditInBuilderLink resumeId={preview.data.resume.id} />}</div>}</div></CardHeader>
          <CardContent className="p-0">
            {!resumeId ? <div className="flex min-h-[500px] flex-col items-center justify-center px-8 text-center"><div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-muted"><FileText className="h-7 w-7 text-muted-foreground" /></div><h2 className="mt-5 text-xl font-semibold">Review before you check</h2><p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">dawn will show the original document when the format supports visual preview, plus the text it can read before sending it through the ATS analysis.</p></div> : preview.isLoading ? <div className="flex min-h-[500px] flex-col items-center justify-center text-center"><Loader2 className="h-8 w-8 animate-spin text-brand" /><p className="mt-4 text-sm text-muted-foreground">Preparing your preview...</p></div> : preview.isError || !preview.data ? <div className="flex min-h-[500px] flex-col items-center justify-center px-8 text-center"><AlertTriangle className="h-8 w-8 text-danger" /><p className="mt-4 font-medium">Preview unavailable</p><p className="mt-1 text-sm text-muted-foreground">Try selecting the resume again or upload a new file.</p></div> : <ResumeDocumentPreview resumeId={resumeId} data={preview.data} />}
          </CardContent>
        </Card>
      </div>

      {error && <div className="flex items-start gap-3 rounded-2xl border border-danger-border bg-danger-soft p-4 text-sm text-danger"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><p>{error}</p></div>}

      <Card className="border-slate-950 bg-slate-950 text-white dark:border-brand-border"><CardContent className="flex flex-col justify-between gap-5 p-6 sm:flex-row sm:items-center sm:p-7"><div><p className="text-sm font-medium text-teal-300">3. Run the ATS check</p><p className="mt-1 text-sm text-slate-300">Your original resume stays unchanged. The result will include score evidence, gaps, and prioritized next actions.</p></div><Button size="lg" className="shrink-0 bg-teal-300 text-slate-950 hover:bg-teal-200" disabled={!canAnalyze} onClick={() => { setError(""); createAnalysis.mutate(); }}>{createAnalysis.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Starting check...</> : <>Check my resume <ArrowRight className="h-4 w-4" /></>}</Button></CardContent></Card>

      <div className="grid gap-4 sm:grid-cols-3">{[{ icon: FileUp, title: "Upload", text: "Bring an existing resume into the checker." }, { icon: Eye, title: "Review", text: "See what the parser can actually read." }, { icon: Check, title: "Improve", text: "Use evidence-based recommendations." }].map(({ icon: Icon, title, text }) => <div key={title} className="rounded-2xl border bg-card p-4"><Icon className="h-4 w-4 text-brand" /><p className="mt-3 text-sm font-medium">{title}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{text}</p></div>)}</div>
    </div>
  );
}
