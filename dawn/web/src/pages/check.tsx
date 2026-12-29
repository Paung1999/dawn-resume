import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { usePageTitle } from "@/lib/use-page-title";
import { useMediaQuery } from "@/lib/use-media-query";
import { api, ApiError } from "@/lib/api";
import type { ResumePreview, ResumeSummary } from "@/lib/types";
import { createJob, wrongJobField } from "@/lib/job-input";
import { cn } from "@/lib/utils";
import { CheckResumePicker } from "@/components/check-resume-picker";
import { describeField, FormError } from "@/components/form-error";
import { PAST_CHECKS_ID, PastChecks } from "@/components/past-checks";
import { ResumeDocumentPreview } from "@/components/resume-document-preview";
import { TemplateThumbnail } from "@/components/template-gallery";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type JobMode = "saved" | "paste" | "none";
const MODES: Array<{ value: JobMode; label: string }> = [
  { value: "saved", label: "Saved job" },
  { value: "paste", label: "Paste a job" },
  { value: "none", label: "No job" }
];
const MIN_JOB_LENGTH = 30;
const ERROR_ID = "check-error";

/** The first page of a resume made in dawn, or the uploaded file itself. */
function SelectedResume({ resume, preview }: { resume: ResumeSummary; preview: ResumePreview | undefined }) {
  const built = useQuery({
    queryKey: ["resume-thumbnail", resume.id, resume.updatedAt],
    queryFn: () => api.getBuilderResume(resume.id),
    staleTime: Infinity,
    enabled: resume.sourceType === "BUILDER"
  });
  if (resume.sourceType === "IMPORTED") {
    return preview ? <ResumeDocumentPreview key={resume.id} resumeId={resume.id} data={preview} /> : <p className="text-muted-foreground">Opening your resume...</p>;
  }
  if (built.isError) return <p className="text-muted-foreground">The preview could not be loaded. You can still check this resume.</p>;
  return (
    <div role="img" aria-label={`First page of ${resume.name}`} className="shadow-xl shadow-slate-900/15 [&_.template-thumbnail]:border-0">
      {built.data ? <TemplateThumbnail content={built.data.content} layout={built.data.layout} /> : <div className="w-full animate-pulse bg-white" style={{ aspectRatio: "210 / 297" }} />}
    </div>
  );
}

/** One page for every check: a resume against a job, or on its own, and the results so far. */
export function CheckPage() {
  usePageTitle("Check a resume");
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // Phones have no room for the preview, so they don't download the file for it.
  const showPreview = useMediaQuery("(min-width: 768px)");
  const [chosenResumeId, setChosenResumeId] = useState(params.get("resumeId") ?? "");
  const [chosenMode, setChosenMode] = useState<JobMode | null>(params.get("mode") === "none" ? "none" : params.get("jobId") ? "saved" : null);
  const [jobId, setJobId] = useState(params.get("jobId") ?? "");
  const [jobTitle, setJobTitle] = useState("");
  const [jobCompany, setJobCompany] = useState("");
  const [jobText, setJobText] = useState("");

  const uploads = useQuery({ queryKey: ["resumes"], queryFn: api.listResumes });
  const builderResumes = useQuery({ queryKey: ["builder-resumes"], queryFn: api.listBuilderResumes });
  const jobs = useQuery({ queryKey: ["jobs"], queryFn: api.listJobs });

  const resumesLoading = uploads.isLoading || builderResumes.isLoading;
  const resumes = [...(uploads.data ?? []), ...(builderResumes.data ?? [])].sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
  const selected = resumesLoading ? undefined : resumes.find((resume) => resume.id === chosenResumeId) ?? resumes[0];
  const mode = chosenMode ?? (jobs.data?.length === 0 ? "paste" : "saved");
  const selectedJob = jobs.data?.find((job) => job.id === jobId);

  const preview = useQuery({
    queryKey: ["resume-preview", selected?.id, selected?.updatedAt],
    queryFn: () => api.getResumePreview(selected!.id),
    enabled: Boolean(selected)
  });

  const check = useMutation({
    mutationFn: async (resumeId: string) => {
      if (mode === "none") {
        const resumeCheck = await api.createResumeCheck(resumeId);
        return `/app/checker/${resumeCheck.id}`;
      }
      let checkedJobId = jobId;
      if (mode === "paste") {
        const job = await createJob({ title: jobTitle, company: jobCompany || undefined, sourceText: jobText });
        checkedJobId = job.id;
        // The job is saved even if the check fails to start, so trying again uses it instead of saving a copy.
        await queryClient.invalidateQueries({ queryKey: ["jobs"] });
        setJobId(job.id);
        setChosenMode("saved");
        setJobTitle(""); setJobCompany(""); setJobText("");
      }
      const analysis = await api.createAnalysis(resumeId, checkedJobId);
      return `/app/analyses/${analysis.id}`;
    },
    onSuccess: (report) => {
      void queryClient.invalidateQueries({ queryKey: ["analyses"] });
      void queryClient.invalidateQueries({ queryKey: ["resume-checks"] });
      navigate(report);
    }
  });

  const wrongField = wrongJobField(check.error);
  const readable = Boolean(preview.data?.preview.text.trim());
  const changeMode = (next: JobMode) => { setChosenMode(next); check.reset(); };
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selected && readable && !check.isPending) check.mutate(selected.id);
  }

  return (
    <div>
      <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl lg:text-[2.5rem]">Check a resume</h1>
      <p className="mt-2.5 max-w-[60ch] text-lg text-muted-foreground">Compare it with a job, or check it on its own.</p>

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-2 lg:items-start lg:gap-14">
        <form onSubmit={handleSubmit} className="min-w-0 space-y-9">
          <CheckResumePicker
            resumes={resumes}
            loading={resumesLoading}
            disabled={check.isPending}
            failed={uploads.isError || builderResumes.isError}
            onRetry={() => { if (uploads.isError) void uploads.refetch(); if (builderResumes.isError) void builderResumes.refetch(); }}
            selected={selected}
            preview={preview}
            onSelect={(resumeId) => { setChosenResumeId(resumeId); check.reset(); }}
          />

          <fieldset className="min-w-0" disabled={check.isPending}>
            <legend className="mb-3 text-[1.375rem] font-semibold leading-tight">Job</legend>
            <div className="flex overflow-hidden rounded-control border border-foreground">
              {MODES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={mode === option.value}
                  onClick={() => changeMode(option.value)}
                  className={cn("min-h-[2.875rem] min-w-0 flex-1 px-1.5 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring", mode === option.value ? "bg-foreground text-background" : "bg-field hover:bg-accent")}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <div className="mt-4">
              {mode === "saved" && (jobs.isError ? (
                <div className="flex flex-wrap items-center gap-3" role="alert">
                  <p className="text-danger">Could not load your saved jobs.</p>
                  <Button type="button" variant="outline" size="sm" disabled={jobs.isFetching} onClick={() => void jobs.refetch()}>{jobs.isFetching ? "Retrying..." : "Retry"}</Button>
                </div>
              ) : jobs.data?.length === 0 ? <p className="text-muted-foreground">No saved jobs yet. Paste one and dawn will save it.</p> : (
                <div className="space-y-2">
                  <Label htmlFor="check-job" className="block font-semibold">Which job?</Label>
                  <select id="check-job" required value={selectedJob?.id ?? ""} onChange={(event) => { setJobId(event.target.value); check.reset(); }} className="h-[2.875rem] w-full rounded-control border border-input bg-field px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <option value="">{jobs.isLoading ? "Loading your jobs..." : "Choose a job"}</option>
                    {jobs.data?.map((job) => <option key={job.id} value={job.id}>{job.title}{job.company ? `, ${job.company}` : ""}</option>)}
                  </select>
                </div>
              ))}
              {mode === "paste" && (
                <div className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2"><Label htmlFor="check-job-title" className="block font-semibold">Role title</Label><Input id="check-job-title" value={jobTitle} maxLength={160} onChange={(event) => setJobTitle(event.target.value)} required {...describeField({ error: wrongField === "title" && ERROR_ID })} /></div>
                    <div className="space-y-2"><Label htmlFor="check-job-company" className="block font-semibold">Company <span className="font-normal text-muted-foreground">(optional)</span></Label><Input id="check-job-company" value={jobCompany} maxLength={160} onChange={(event) => setJobCompany(event.target.value)} /></div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="check-job-text" className="block font-semibold">Job description</Label>
                    <Textarea id="check-job-text" value={jobText} minLength={MIN_JOB_LENGTH} onChange={(event) => setJobText(event.target.value)} {...describeField({ error: wrongField === "text" && ERROR_ID, hint: "check-job-help" })} className="min-h-36" required />
                  </div>
                  <p id="check-job-help" className="text-muted-foreground">dawn saves it to Applications.</p>
                </div>
              )}
              {mode === "none" && <p className="max-w-[52ch] text-muted-foreground">dawn checks whether software can read the file, whether anything important is missing, and how clear the writing is.</p>}
            </div>

            <FormError id={ERROR_ID} className="mt-4">{check.error && (check.error instanceof ApiError ? check.error.message : "Could not start the check. Try again.")}</FormError>
            <Button type="submit" disabled={!readable || check.isPending} className="mt-6 h-[3.25rem] px-6 text-lg">{check.isPending ? "Starting the check..." : mode === "none" ? "Check the resume" : "Check the match"}</Button>
          </fieldset>
        </form>

        {showPreview && (
          <section aria-label="Resume preview" className="min-w-0 bg-secondary px-6 py-8 sm:px-10 sm:py-10 xl:px-[4.375rem]">
            {selected ? <SelectedResume resume={selected} preview={preview.data} /> : <p className="text-muted-foreground">{resumesLoading ? "Loading..." : "Your resume will appear here."}</p>}
          </section>
        )}
      </div>

      <PastChecks ready={!resumesLoading && !jobs.isLoading} />
    </div>
  );
}

/** The old Resume Checker page is now the "No job" choice. Links to it keep the resume they named. */
export function ResumeCheckerRedirect() {
  const [params] = useSearchParams();
  const resumeId = params.get("resumeId");
  return <Navigate to={`/app/check?${new URLSearchParams({ mode: "none", ...(resumeId && { resumeId }) })}`} replace />;
}

/** The old history page is now the list under the form. */
export function HistoryRedirect() {
  return <Navigate to={`/app/check#${PAST_CHECKS_ID}`} replace />;
}
