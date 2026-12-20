import { useId, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, BriefcaseBusiness, Check, ChevronDown, FileText, Loader2, PenLine, Plus, Radar, Trash2 } from "lucide-react";
import { usePageTitle } from "@/lib/use-page-title";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  CLOSED_STAGES, STAGES, dateOnly, daysSince, followUpState, formatDateOnly, localToday, needsFollowUp, stageLabel
} from "@/lib/applications";
import type { ApplicationStatus, ApplicationUpdate, JobDescription, ResumeSummary } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

type Filter = "all" | "SAVED" | "APPLIED" | "INTERVIEW" | "OFFER" | "closed" | "followups";

const FILTERS: Array<{ value: Filter; label: string; matches: (job: JobDescription) => boolean }> = [
  { value: "all", label: "All", matches: () => true },
  { value: "SAVED", label: "Saved", matches: (job) => job.applicationStatus === "SAVED" },
  { value: "APPLIED", label: "Applied", matches: (job) => job.applicationStatus === "APPLIED" },
  { value: "INTERVIEW", label: "Interview", matches: (job) => job.applicationStatus === "INTERVIEW" },
  { value: "OFFER", label: "Offer", matches: (job) => job.applicationStatus === "OFFER" },
  { value: "closed", label: "Closed", matches: (job) => CLOSED_STAGES.includes(job.applicationStatus) },
  { value: "followups", label: "Follow-ups due", matches: (job) => needsFollowUp(job) }
];

const selectClass = "flex h-10 w-full rounded-xl border border-input bg-field px-3 text-sm outline-none focus:ring-2 focus:ring-ring";

function FollowUpBadge({ job }: { job: JobDescription }) {
  const state = followUpState(job);
  if (!state || !job.followUpAt) return null;
  const date = formatDateOnly(job.followUpAt);
  if (state === "overdue") return <Badge className="border-danger-border bg-danger-soft text-danger"><BellRing className="mr-1 h-3 w-3" aria-hidden="true" />Follow-up overdue · {date}</Badge>;
  if (state === "due") return <Badge className="border-warning-border bg-warning-soft text-warning"><BellRing className="mr-1 h-3 w-3" aria-hidden="true" />Follow up today</Badge>;
  return <Badge className="border-border bg-surface-muted text-muted-foreground">Follow up {date}</Badge>;
}

/** The editable details of one application, with its stage timeline. */
function ApplicationDetails({ job, uploads, builderResumes, promptForResume, onSaved, onRemove }: {
  job: JobDescription;
  uploads: ResumeSummary[];
  builderResumes: ResumeSummary[];
  promptForResume: boolean;
  onSaved: (job: JobDescription) => void;
  onRemove: () => void;
}) {
  const id = useId();
  const [appliedAt, setAppliedAt] = useState(job.appliedAt ? dateOnly(job.appliedAt) : "");
  const [followUpAt, setFollowUpAt] = useState(job.followUpAt ? dateOnly(job.followUpAt) : "");
  const [notes, setNotes] = useState(job.applicationNotes ?? "");
  const [sentResumeId, setSentResumeId] = useState(job.sentResumeId ?? "");
  const detail = useQuery({ queryKey: ["job", job.id], queryFn: () => api.getJob(job.id) });

  const save = useMutation({
    mutationFn: () => {
      const input: ApplicationUpdate = {
        appliedAt: appliedAt || null,
        followUpAt: followUpAt || null,
        notes: notes.trim() || null
      };
      // Only send the resume when it changed, so an unchanged choice doesn't save another version.
      if (sentResumeId !== (job.sentResumeId ?? "")) input.sentResumeId = sentResumeId || null;
      return api.updateApplication(job.id, input);
    },
    onSuccess: onSaved
  });
  const edit = (setter: (value: string) => void) => (value: string) => { setter(value); save.reset(); };
  const events = detail.data?.events ?? [];

  return (
    <div className="mt-4 space-y-5 border-t pt-4">
      <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
        {promptForResume && !job.sentResumeId && <p className="rounded-xl bg-accent px-3 py-2 text-sm text-accent-foreground">Which resume did you send? Recording it keeps the exact version, even if you edit the resume later.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor={`${id}-resume`}>Resume sent</Label>
            <select id={`${id}-resume`} className={selectClass} value={sentResumeId} onChange={(event) => edit(setSentResumeId)(event.target.value)}>
              <option value="">Not recorded</option>
              {builderResumes.length > 0 && <optgroup label="Built in dawn">{builderResumes.map((resume) => <option key={resume.id} value={resume.id}>{resume.name}</option>)}</optgroup>}
              {uploads.length > 0 && <optgroup label="Uploaded">{uploads.map((resume) => <option key={resume.id} value={resume.id}>{resume.name}</option>)}</optgroup>}
            </select>
            {job.sentResume && job.sentResumeVersion && <p className="text-xs text-muted-foreground">Saved as version {job.sentResumeVersion.versionNumber}.</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor={`${id}-applied`}>Applied on</Label>
              <Input id={`${id}-applied`} type="date" value={appliedAt} onChange={(event) => edit(setAppliedAt)(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${id}-follow-up`}>Follow up on</Label>
              <Input id={`${id}-follow-up`} type="date" value={followUpAt} onChange={(event) => edit(setFollowUpAt)(event.target.value)} />
            </div>
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-notes`}>Notes</Label>
          <Textarea id={`${id}-notes`} value={notes} maxLength={5000} placeholder="Contact name, interview times, what was discussed..." onChange={(event) => edit(setNotes)(event.target.value)} className="min-h-24" />
        </div>
        {save.error && <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{save.error instanceof ApiError ? save.error.message : "Could not save this application."}</p>}
        {save.isSuccess && <p role="status" className="flex items-center gap-2 text-sm text-brand"><Check className="h-4 w-4" aria-hidden="true" />Saved.</p>}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" size="sm" disabled={save.isPending}>{save.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving...</> : "Save details"}</Button>
          <Link to={`/app/jobs/${encodeURIComponent(job.id)}/cover-letter`} className={buttonVariants({ variant: "outline", size: "sm" })}><PenLine className="h-4 w-4" /> {job.coverLetter ? "Edit cover letter" : "Write cover letter"}</Link>
          <Link to={`/app/check?jobId=${encodeURIComponent(job.id)}`} className={buttonVariants({ variant: "outline", size: "sm" })}><Radar className="h-4 w-4" /> Check a resume against this job</Link>
          <Button type="button" variant="ghost" size="sm" className="ml-auto text-muted-foreground hover:bg-danger-soft hover:text-danger" onClick={onRemove}><Trash2 className="h-4 w-4" /> Remove</Button>
        </div>
      </form>

      <div>
        <h4 className="text-sm font-medium">Timeline</h4>
        {detail.isLoading ? <p className="mt-2 text-sm text-muted-foreground">Loading...</p> : (
          <ol className="mt-2 space-y-1.5 text-sm">
            {events.map((event) => (
              <li key={event.id} className="flex flex-wrap gap-x-2 text-muted-foreground">
                <span className="font-medium text-foreground">{stageLabel(event.toStatus)}</span>
                <span>{new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(event.createdAt))}</span>
              </li>
            ))}
            <li className="flex flex-wrap gap-x-2 text-muted-foreground"><span className="font-medium text-foreground">Saved</span><span>{new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(job.createdAt))}</span></li>
          </ol>
        )}
      </div>
    </div>
  );
}

function ApplicationRow({ job, uploads, builderResumes, onRemove }: {
  job: JobDescription;
  uploads: ResumeSummary[];
  builderResumes: ResumeSummary[];
  onRemove: () => void;
}) {
  const queryClient = useQueryClient();
  const detailsId = useId();
  const [open, setOpen] = useState(false);
  const [promptForResume, setPromptForResume] = useState(false);

  const replaceJob = (updated: JobDescription) => {
    queryClient.setQueryData<JobDescription[]>(["jobs"], (current) => current?.map((item) => item.id === updated.id ? updated : item));
    void queryClient.invalidateQueries({ queryKey: ["job", updated.id] });
  };
  const changeStage = useMutation({
    mutationFn: (status: ApplicationStatus) => api.updateApplication(job.id, {
      status,
      // Record the applied date as today on this device, not the server's date.
      ...(status === "APPLIED" && !job.appliedAt ? { appliedAt: localToday() } : {})
    }),
    onSuccess: (updated, status) => {
      replaceJob(updated);
      if (status === "APPLIED" && !updated.sentResumeId) {
        setPromptForResume(true);
        setOpen(true);
      }
    }
  });

  const inStageDays = daysSince(job.statusChangedAt);
  const details: string[] = [];
  if (job.appliedAt) details.push(`Applied ${formatDateOnly(job.appliedAt)}`);
  if (job.applicationStatus !== "SAVED") details.push(`${stageLabel(job.applicationStatus)} for ${inStageDays === 0 ? "less than a day" : `${inStageDays} day${inStageDays === 1 ? "" : "s"}`}`);
  if (job.sentResume) details.push(`Sent ${job.sentResume.name}${job.sentResumeVersion ? ` (v${job.sentResumeVersion.versionNumber})` : ""}`);

  return (
    <li>
      <Card>
        <CardContent className="p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h3 className="font-semibold">{job.title}</h3>
              <p className="text-sm text-muted-foreground">{job.company || "Company not specified"}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {job.bestCheck && <Link to={`/app/analyses/${job.bestCheck.analysisId}`} className="rounded-full border border-brand-border bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground hover:underline">Match {job.bestCheck.score}</Link>}
              <label className="sr-only" htmlFor={`${detailsId}-stage`}>Stage for {job.title}</label>
              <select id={`${detailsId}-stage`} className={cn(selectClass, "h-9 w-36")} value={job.applicationStatus} disabled={changeStage.isPending} onChange={(event) => changeStage.mutate(event.target.value as ApplicationStatus)}>
                {STAGES.map((stage) => <option key={stage.value} value={stage.value}>{stage.label}</option>)}
              </select>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
            {details.length > 0 ? <span>{details.join(" · ")}</span> : <span>Not applied yet</span>}
            <FollowUpBadge job={job} />
            {job.coverLetter && <Link to={`/app/jobs/${encodeURIComponent(job.id)}/cover-letter`} className="inline-flex items-center rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground hover:text-foreground"><FileText className="mr-1 h-3 w-3" aria-hidden="true" />Cover letter</Link>}
          </div>
          {changeStage.error && <p role="alert" className="mt-2 text-sm text-danger">{changeStage.error instanceof ApiError ? changeStage.error.message : "Could not change the stage."}</p>}
          <button
            type="button"
            className="mt-3 inline-flex items-center gap-1 rounded-lg text-sm font-medium text-subtle hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-expanded={open}
            aria-controls={`${detailsId}-details`}
            onClick={() => setOpen((current) => !current)}
          >
            <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden="true" /> Details
          </button>
          <div id={`${detailsId}-details`} hidden={!open}>
            {open && <ApplicationDetails job={job} uploads={uploads} builderResumes={builderResumes} promptForResume={promptForResume} onSaved={replaceJob} onRemove={onRemove} />}
          </div>
        </CardContent>
      </Card>
    </li>
  );
}

export function JobsPage() {
  usePageTitle("Applications");
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const jobs = useQuery({ queryKey: ["jobs"], queryFn: api.listJobs });
  const uploads = useQuery({ queryKey: ["resumes"], queryFn: api.listResumes });
  const builderResumes = useQuery({ queryKey: ["builder-resumes"], queryFn: api.listBuilderResumes });
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [sourceText, setSourceText] = useState("");
  const [error, setError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [pendingDelete, setPendingDelete] = useState<{ id: string; title: string } | null>(null);

  const requested = searchParams.get("stage");
  const filter: Filter = FILTERS.some((option) => option.value === requested) ? requested as Filter : "all";
  const setFilter = (value: Filter) => setSearchParams(value === "all" ? {} : { stage: value }, { replace: true });

  const create = useMutation({
    mutationFn: () => api.createJob({ title, company: company || undefined, sourceText }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
      setShowCreate(false);
      setTitle(""); setCompany(""); setSourceText("");
    },
    onError: (caught) => setError(caught instanceof ApiError ? caught.message : "Could not save the job description.")
  });

  const remove = useMutation({
    mutationFn: (jobId: string) => api.deleteJob(jobId),
    onSuccess: async (_, jobId) => {
      setDeleteError("");
      queryClient.setQueryData<JobDescription[]>(["jobs"], (current) => current?.filter((job) => job.id !== jobId));
      await queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: (caught) => setDeleteError(caught instanceof ApiError ? caught.message : "Could not remove this job."),
    onSettled: () => setPendingDelete(null)
  });

  const all = jobs.data ?? [];
  const today = localToday();
  const visible = all.filter((job) => (FILTERS.find((option) => option.value === filter) ?? FILTERS[0]).matches(job));
  // Applications needing a follow-up come first, then the most recently changed.
  const sorted = [...visible].sort((left, right) =>
    Number(needsFollowUp(right, today)) - Number(needsFollowUp(left, today)) || right.statusChangedAt.localeCompare(left.statusChangedAt)
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div><p className="eyebrow">Job search</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Applications</h1><p className="mt-2 text-muted-foreground">Save the jobs you're interested in, then track each one from first look to offer.</p></div>
        <Button id="add-job-description-button" className="shrink-0 self-start sm:self-auto" onClick={() => setShowCreate((value) => !value)}><Plus className="h-4 w-4" /> Add job</Button>
      </div>

      {showCreate && (
        <Card className="border-brand-border bg-accent/40">
          <CardHeader><CardTitle>Save a job</CardTitle><CardDescription>Paste the full job description for the most useful checks.</CardDescription></CardHeader>
          <CardContent>
            <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); setError(""); create.mutate(); }}>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2"><Label htmlFor="job-title">Role title</Label><Input id="job-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Senior product engineer" required /></div>
                <div className="space-y-2"><Label htmlFor="job-company">Company <span className="text-muted-foreground">(optional)</span></Label><Input id="job-company" value={company} onChange={(event) => setCompany(event.target.value)} placeholder="Bright Pixel" /></div>
              </div>
              <div className="space-y-2"><Label htmlFor="job-description">Job description</Label><Textarea className="min-h-56" id="job-description" value={sourceText} onChange={(event) => setSourceText(event.target.value)} placeholder="Paste the responsibilities, qualifications, and skills..." minLength={30} required /></div>
              {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
              <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setShowCreate(false)}>Cancel</Button><Button disabled={create.isPending}>{create.isPending ? "Saving..." : "Save job"}</Button></div>
            </form>
          </CardContent>
        </Card>
      )}

      {deleteError && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
          <p>{deleteError}</p>
          <Button type="button" variant="ghost" size="sm" onClick={() => setDeleteError("")}>Dismiss</Button>
        </div>
      )}

      {jobs.isLoading ? <p className="text-sm text-muted-foreground">Loading applications...</p> :
        jobs.isError ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-danger-border bg-danger-soft p-6 text-center" role="alert">
            <p className="text-sm text-danger">Could not load your applications.</p>
            <Button type="button" variant="outline" size="sm" disabled={jobs.isFetching} onClick={() => void jobs.refetch()}>
              {jobs.isFetching ? "Retrying..." : "Retry"}
            </Button>
          </div>
        ) : all.length ? (
          <>
            <div role="group" aria-label="Filter applications by stage" className="flex flex-wrap gap-2">
              {FILTERS.map((option) => {
                const count = all.filter(option.matches).length;
                const active = option.value === filter;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilter(option.value)}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active ? "border-ring bg-accent font-medium text-accent-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground",
                      option.value === "followups" && count > 0 && !active && "border-warning-border text-warning"
                    )}
                  >
                    {option.label} <span className="tabular-nums">{count}</span>
                  </button>
                );
              })}
            </div>
            {sorted.length ? (
              <ul className="space-y-3" aria-label={`${FILTERS.find((option) => option.value === filter)?.label ?? "All"} applications`}>
                {sorted.map((job) => (
                  <ApplicationRow
                    key={job.id}
                    job={job}
                    uploads={uploads.data?.filter((resume) => resume.sourceType === "IMPORTED") ?? []}
                    builderResumes={builderResumes.data ?? []}
                    onRemove={() => setPendingDelete({ id: job.id, title: job.title })}
                  />
                ))}
              </ul>
            ) : <p className="glass rounded-2xl border p-6 text-center dark:shadow-none text-sm text-muted-foreground">No applications in this stage.</p>}
          </>
        ) : <Card><CardContent className="py-16 text-center"><BriefcaseBusiness className="mx-auto h-8 w-8 text-muted-foreground" /><p className="mt-4 font-medium">No jobs saved yet</p><p className="mt-1 text-sm text-muted-foreground">Save a job to check your resume against it and track your application.</p><Button className="mt-5" onClick={() => setShowCreate(true)}>Add a job</Button></CardContent></Card>}
      <ConfirmDialog open={Boolean(pendingDelete)} fallbackFocusId="add-job-description-button" title="Remove this job?" description={pendingDelete ? `“${pendingDelete.title}”, its application details, and checks that used this job will be removed.` : ""} confirmLabel="Remove job" pending={remove.isPending} onCancel={() => setPendingDelete(null)} onConfirm={() => pendingDelete && remove.mutate(pendingDelete.id)} />
    </div>
  );
}
