import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePageTitle } from "@/lib/use-page-title";
import { api, ApiError } from "@/lib/api";
import { createJob, wrongJobField, type JobField } from "@/lib/job-input";
import { cn } from "@/lib/utils";
import { CLOSED_STAGES, localToday, needsFollowUp, nextStepFor, stageLabel } from "@/lib/applications";
import { forgetSavedDraft, keepDraft, readDrafts } from "@/lib/drafts";
import type { JobDescription } from "@/lib/types";
import { ApplicationDetails, type ApplicationDraft } from "@/components/application-details";
import { OutOf100 } from "@/components/out-of";
import { Dee } from "@/components/dee";
import { PAGE_TITLE, SECTION_TITLE } from "@/components/page-layout";
import { describeField, FormError } from "@/components/form-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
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

/** Below lg the details sit under the list instead of beside it. */
const isStacked = () => window.matchMedia?.("(max-width: 1023px)").matches ?? false;

export function JobsPage() {
  usePageTitle("Applications");
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const jobs = useQuery({ queryKey: ["jobs"], queryFn: api.listJobs });
  const uploads = useQuery({ queryKey: ["resumes"], queryFn: api.listResumes });
  const builderResumes = useQuery({ queryKey: ["builder-resumes"], queryFn: api.listBuilderResumes });
  // Overview's "Add a job" opens the form straight away.
  const [showCreate, setShowCreate] = useState(() => searchParams.has("new"));
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [sourceText, setSourceText] = useState("");
  const [error, setError] = useState<{ message: string; field?: JobField } | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [pendingDelete, setPendingDelete] = useState<{ id: string; title: string } | null>(null);
  // Kept here, not in the details panel, so choosing another job doesn't lose what was typed.
  // Each change is also kept in this browser, for when the page is left.
  const [drafts, setDrafts] = useState(() => readDrafts<ApplicationDraft>("application"));
  const [askForResume, setAskForResume] = useState<string | null>(null);
  const detailsHeadingRef = useRef<HTMLHeadingElement>(null);
  const movingToDetails = useRef(true);

  const requestedStage = searchParams.get("stage");
  const requestedJob = searchParams.get("job");
  const filter = FILTERS.find((option) => option.value === requestedStage) ?? FILTERS[0];

  /** The stage filter and the chosen job live in the address, so links can open either. */
  const show = (stage: Filter, jobId?: string) => setSearchParams({ ...(stage !== "all" && { stage }), ...(jobId && { job: jobId }) }, { replace: true });

  const create = useMutation({
    mutationFn: () => createJob({ title, company: company || undefined, sourceText }),
    onSuccess: async (created) => {
      setShowCreate(false);
      setTitle(""); setCompany(""); setSourceText("");
      await queryClient.invalidateQueries({ queryKey: ["jobs"] });
      show("all", created.id);
    },
    onError: (caught) => setError({ message: caught instanceof ApiError ? caught.message : "Could not save the job description.", field: wrongJobField(caught) })
  });

  const remove = useMutation({
    mutationFn: (jobId: string) => api.deleteJob(jobId),
    onSuccess: async (_, jobId) => {
      setDeleteError("");
      keepDraft("application", jobId, undefined);
      keepDraft("cover-letter", jobId, undefined);
      queryClient.setQueryData<JobDescription[]>(["jobs"], (current) => current?.filter((job) => job.id !== jobId));
      await queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: (caught) => setDeleteError(caught instanceof ApiError ? caught.message : "Could not remove this job."),
    onSettled: () => setPendingDelete(null)
  });

  const replaceJob = (updated: JobDescription) => {
    queryClient.setQueryData<JobDescription[]>(["jobs"], (current) => current?.map((item) => item.id === updated.id ? updated : item));
    void queryClient.invalidateQueries({ queryKey: ["job", updated.id] });
  };

  const all = jobs.data ?? [];
  // Nobody has to look for the form when there is nothing else on the page.
  const firstVisit = jobs.isSuccess && all.length === 0;
  const today = localToday();
  // Applications needing a follow-up come first, then the most recently changed.
  const visible = all.filter(filter.matches).sort((left, right) =>
    Number(needsFollowUp(right, today)) - Number(needsFollowUp(left, today)) || right.statusChangedAt.localeCompare(left.statusChangedAt)
  );
  const selected = all.find((job) => job.id === requestedJob) ?? visible[0];

  const goToDetails = () => {
    detailsHeadingRef.current?.focus({ preventScroll: true });
    detailsHeadingRef.current?.scrollIntoView({ block: "start" });
  };
  const choose = (jobId: string) => {
    if (jobId !== selected?.id) movingToDetails.current = true;
    else if (isStacked()) goToDetails();
    show(filter.value, jobId);
  };
  const backToList = () => {
    const button = document.getElementById(`application-${selected?.id}`) ?? document.getElementById("applications-heading");
    button?.focus({ preventScroll: true });
    button?.scrollIntoView({ block: "center" });
  };

  // On phones the details start off screen, so choosing a job, or following a link to one, moves there once it is shown.
  const selectedId = selected?.id;
  useEffect(() => {
    if (!movingToDetails.current || !selectedId) return;
    const frame = requestAnimationFrame(() => {
      movingToDetails.current = false;
      if (selectedId === requestedJob && isStacked()) goToDetails();
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedId, requestedJob]);

  const saveJobForm = (
    <section aria-labelledby="save-job-heading" className="bg-secondary px-5 py-6 sm:px-7">
      <h2 id="save-job-heading" className={SECTION_TITLE}>Save a job</h2>
      <p className="mt-1 text-muted-foreground">Paste the full job description for the most useful checks.</p>
      <form className="mt-5 space-y-5" onSubmit={(event) => { event.preventDefault(); setError(null); create.mutate(); }}>
        <div className={cn("grid gap-4", !firstVisit && "md:grid-cols-2")}>
          <div className="space-y-2"><Label htmlFor="job-title" className="block font-semibold">Role title</Label><Input id="job-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Senior product engineer" required {...describeField({ error: error?.field === "title" && "save-job-error" })} /></div>
          <div className="space-y-2"><Label htmlFor="job-company" className="block font-semibold">Company <span className="font-normal text-muted-foreground">(optional)</span></Label><Input id="job-company" value={company} onChange={(event) => setCompany(event.target.value)} placeholder="Bright Pixel" {...describeField({ error: error?.field === "company" && "save-job-error" })} /></div>
        </div>
        <div className="space-y-2"><Label htmlFor="job-description" className="block font-semibold">Job description</Label><Textarea className="min-h-56" id="job-description" value={sourceText} onChange={(event) => setSourceText(event.target.value)} placeholder="Paste the responsibilities, qualifications, and skills..." minLength={30} required {...describeField({ error: error?.field === "text" && "save-job-error" })} /></div>
        <FormError id="save-job-error" className="text-sm">{error?.message}</FormError>
        <div className="flex flex-wrap gap-3"><Button disabled={create.isPending}>{create.isPending ? "Saving..." : "Save job"}</Button>{!firstVisit && <Button type="button" variant="ghost" onClick={() => setShowCreate(false)}>Cancel</Button>}</div>
      </form>
    </section>
  );

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 id="applications-heading" tabIndex={-1} className={cn(PAGE_TITLE, "focus:outline-none")}>Applications</h1>
        {!firstVisit && <Button id="add-job-description-button" className="text-base" aria-expanded={showCreate} onClick={() => setShowCreate((value) => !value)}>Add job</Button>}
      </div>

      {showCreate && !firstVisit && <div className="mt-6">{saveJobForm}</div>}

      {deleteError && (
        <div className="mt-6 flex items-center justify-between gap-3 rounded-control bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
          <p>{deleteError}</p>
          <Button type="button" variant="ghost" size="sm" onClick={() => setDeleteError("")}>Dismiss</Button>
        </div>
      )}

      {jobs.isLoading ? <p className="mt-8 text-muted-foreground">Loading applications...</p> :
        jobs.isError ? (
          <div className="mt-8 space-y-3" role="alert">
            <p className="text-danger">Could not load your applications.</p>
            <Button type="button" variant="outline" disabled={jobs.isFetching} onClick={() => void jobs.refetch()}>{jobs.isFetching ? "Retrying..." : "Retry"}</Button>
          </div>
        ) : firstVisit ? (
          <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-10 lg:mt-10 lg:grid-cols-2 lg:gap-16">
            <div>
              <div className="flex justify-center border-b border-foreground lg:min-h-[17.5rem] lg:items-end"><Dee pose="sleep" className="w-48 lg:w-[18.6875rem]" /></div>
              <h2 className="mt-7 text-[1.75rem] font-semibold leading-tight tracking-tight">No jobs yet</h2>
              <p className="mt-2 max-w-[27rem] text-lg text-muted-foreground">Save the first one and Dee gets up. dawn keeps the resume you send and reminds you when to follow up.</p>
            </div>
            {saveJobForm}
          </div>
        ) : (
          <>
            <div role="group" aria-label="Filter applications by stage" className="mt-5 flex flex-wrap gap-x-6 border-b border-foreground">
              {FILTERS.map((option) => {
                const count = all.filter(option.matches).length;
                const active = option.value === filter.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => show(option.value)}
                    className={cn(
                      "h-[2.875rem] border-y-[3px] border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active ? "border-b-brand font-semibold text-foreground" : "text-muted-foreground hover:text-foreground",
                      option.value === "followups" && count > 0 && !active && "font-semibold text-warning"
                    )}
                  >
                    {option.label} <span className="tabular-nums">{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-12">
              {visible.length ? (
                <table className="w-full table-fixed text-left">
                  <caption className="sr-only">{filter.label} applications. Choose a job to see its details.</caption>
                  <thead className="text-[0.9375rem] text-muted-foreground">
                    <tr className="border-b align-bottom">
                      <th scope="col" className="py-2.5 pl-3 pr-4 font-medium sm:w-[42%]">Job</th>
                      <th scope="col" className="hidden py-2.5 pr-4 font-medium sm:table-cell sm:w-[17%]">Stage</th>
                      <th scope="col" className="w-[36%] py-2.5 pr-3 font-medium sm:w-auto">Next step</th>
                      <th scope="col" className="w-16 py-2.5 pr-3 text-right font-medium sm:w-24">Match<OutOf100 className="block sm:ml-1 sm:inline" /></th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((job) => {
                      const isSelected = job.id === selected?.id;
                      const next = nextStepFor(job, today);
                      return (
                        // The whole row can be clicked. The button inside it is what keyboards and screen readers use.
                        <tr key={job.id} onClick={() => choose(job.id)} className={cn("cursor-pointer border-b align-top", isSelected ? "bg-secondary" : "hover:bg-surface-muted")}>
                          <th scope="row" className="font-normal">
                            <button type="button" id={`application-${job.id}`} aria-pressed={isSelected} aria-controls="application-details" className="w-full break-words px-3 py-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                              <span className="block font-semibold">{job.title}</span>
                              <span className="block text-muted-foreground">{job.company || "Company not specified"}</span>
                              <span className="block text-sm text-muted-foreground sm:hidden">{stageLabel(job.applicationStatus)}</span>
                            </button>
                          </th>
                          <td className="hidden py-3.5 pr-4 sm:table-cell">{stageLabel(job.applicationStatus)}</td>
                          <td className={cn("break-words py-3.5 pr-3", next.urgent ? "font-semibold text-warning" : "text-muted-foreground")}>{next.label}</td>
                          <td className="py-3.5 pr-3 text-right text-lg font-semibold leading-6 tabular-nums">{job.bestCheck?.score ?? <span className="sr-only">Not checked</span>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : <p className="pt-7 text-muted-foreground">{filter.value === "followups" ? "No follow-ups are due." : "No jobs at this stage. Change a job's stage in its details to move it here."}</p>}

              {selected && (
                <ApplicationDetails
                  key={selected.id}
                  job={selected}
                  uploads={uploads.data?.filter((resume) => resume.sourceType === "IMPORTED") ?? []}
                  builderResumes={builderResumes.data ?? []}
                  draft={drafts[selected.id]}
                  promptForResume={askForResume === selected.id}
                  headingRef={detailsHeadingRef}
                  onDraftChange={(draft) => {
                    setDrafts((current) => ({ ...current, [selected.id]: draft }));
                    keepDraft("application", selected.id, draft);
                  }}
                  onDetailsSaved={(updated, saved) => {
                    replaceJob(updated);
                    forgetSavedDraft("application", updated.id, saved);
                    setDrafts((current) => current[updated.id] === saved ? { ...current, [updated.id]: undefined } : current);
                  }}
                  onStageChanged={(updated, status) => {
                    replaceJob(updated);
                    if (status === "APPLIED" && !updated.sentResumeId) setAskForResume(updated.id);
                  }}
                  onStageChanging={() => show(filter.value, selected.id)}
                  onBackToList={backToList}
                  onRemove={() => setPendingDelete({ id: selected.id, title: selected.title })}
                />
              )}
            </div>
          </>
        )}
      <ConfirmDialog open={Boolean(pendingDelete)} fallbackFocusId="applications-heading" title="Remove this job?" description={pendingDelete ? `“${pendingDelete.title}”, its application details, and checks that used this job will be removed.` : ""} confirmLabel="Remove job" pending={remove.isPending} onCancel={() => setPendingDelete(null)} onConfirm={() => pendingDelete && remove.mutate(pendingDelete.id)} />
    </div>
  );
}
