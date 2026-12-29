import { useId, useState, type RefObject } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
import { STAGES, dateOnly, daysSince, localToday, stageLabel } from "@/lib/applications";
import type { ApplicationStatus, ApplicationUpdate, JobDescription, ResumeSummary } from "@/lib/types";
import { FormError } from "@/components/form-error";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatDate } from "@/lib/utils";

const SELECT = "h-11 w-full rounded-control border border-input bg-field px-3 outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";
const TEXT_LINK = "inline-flex min-h-11 items-center rounded font-semibold text-brand underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Edits not saved yet. Only the fields that were touched, so the rest keep following the saved job. */
export type ApplicationDraft = Partial<{ appliedAt: string; followUpAt: string; notes: string; sentResumeId: string }>;

type ApplicationDetailsProps = {
  job: JobDescription;
  uploads: ResumeSummary[];
  builderResumes: ResumeSummary[];
  draft: ApplicationDraft | undefined;
  promptForResume: boolean;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onDraftChange: (draft: ApplicationDraft | undefined) => void;
  /** Called with the draft that was saved, so newer edits made while saving are kept. */
  onDetailsSaved: (job: JobDescription, saved: ApplicationDraft | undefined) => void;
  /** Called before the change is sent: the job may leave the current filter, and must stay open. */
  onStageChanging: () => void;
  onStageChanged: (job: JobDescription, status: ApplicationStatus) => void;
  onBackToList: () => void;
  onRemove: () => void;
};

/** Everything about the chosen application. Render it with key={job.id}, so messages never carry over to another job. */
export function ApplicationDetails({ job, uploads, builderResumes, draft, promptForResume, headingRef, onDraftChange, onDetailsSaved, onStageChanging, onStageChanged, onBackToList, onRemove }: ApplicationDetailsProps) {
  const id = useId();
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const detail = useQuery({ queryKey: ["job", job.id], queryFn: () => api.getJob(job.id) });
  const saved = {
    appliedAt: job.appliedAt ? dateOnly(job.appliedAt) : "",
    followUpAt: job.followUpAt ? dateOnly(job.followUpAt) : "",
    notes: job.applicationNotes ?? "",
    sentResumeId: job.sentResumeId ?? ""
  };
  const values = { ...saved, ...draft };
  const changed = (Object.keys(saved) as Array<keyof typeof saved>).some((field) => values[field] !== saved[field]);

  const changeStage = useMutation({
    mutationFn: (status: ApplicationStatus) => api.updateApplication(job.id, {
      status,
      // Record the applied date as today on this device, not the server's date.
      ...(status === "APPLIED" && !job.appliedAt ? { appliedAt: localToday() } : {})
    }),
    onSuccess: onStageChanged
  });
  const save = useMutation({
    mutationFn: () => {
      const input: ApplicationUpdate = {
        appliedAt: values.appliedAt || null,
        followUpAt: values.followUpAt || null,
        notes: values.notes.trim() || null
      };
      // Only send the resume when it changed, so an unchanged choice doesn't save another version.
      if (values.sentResumeId !== saved.sentResumeId) input.sentResumeId = values.sentResumeId || null;
      return api.updateApplication(job.id, input);
    },
    onMutate: () => draft,
    onSuccess: (updated, _, savedDraft) => onDetailsSaved(updated, savedDraft)
  });
  const edit = (fields: ApplicationDraft) => {
    const next = { ...draft, ...fields };
    // A field put back to its saved value is no longer an edit. While saving, the saved values are about to change.
    if (!save.isPending) {
      for (const field of Object.keys(next) as Array<keyof typeof saved>) if (next[field] === saved[field]) delete next[field];
      save.reset();
    }
    onDraftChange(Object.keys(next).length ? next : undefined);
  };

  const daysInStage = daysSince(job.statusChangedAt);
  // A resume that was deleted, or is still loading, must not look like "Not recorded".
  const sentIsListed = [...uploads, ...builderResumes].some((resume) => resume.id === job.sentResumeId);

  return (
    <aside id="application-details" aria-labelledby={`${id}-title`} className="bg-secondary px-5 pb-6 pt-6 sm:px-7 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7.5rem)] lg:overflow-y-auto lg:[scrollbar-width:thin]">
      <button type="button" onClick={onBackToList} className={cn(TEXT_LINK, "-mt-2 mb-2 lg:hidden")}>Back to the list</button>
      <h2 id={`${id}-title`} ref={headingRef} tabIndex={-1} className="scroll-mt-24 break-words text-[1.375rem] font-semibold leading-tight focus:outline-none">{job.title}</h2>
      <p className="mt-0.5 break-words text-muted-foreground">{job.company || "Company not specified"}</p>

      <div className="mt-5 space-y-2">
        <Label htmlFor={`${id}-stage`} className="block font-semibold">Stage</Label>
        <select id={`${id}-stage`} aria-describedby={changeStage.error ? `${id}-stage-error` : undefined} className={SELECT} value={job.applicationStatus} disabled={changeStage.isPending} onChange={(event) => { onStageChanging(); changeStage.mutate(event.target.value as ApplicationStatus); }}>
          {STAGES.map((stage) => <option key={stage.value} value={stage.value}>{stage.label}</option>)}
        </select>
        <FormError plain id={`${id}-stage-error`} className="text-sm">{changeStage.error && (changeStage.error instanceof ApiError ? changeStage.error.message : "Could not change the stage.")}</FormError>
        {job.applicationStatus !== "SAVED" && <p className="text-sm text-muted-foreground">{stageLabel(job.applicationStatus)} for {daysInStage === 0 ? "less than a day" : `${daysInStage} day${daysInStage === 1 ? "" : "s"}`}.</p>}
      </div>

      <form className="mt-5 space-y-5 border-y border-panel-line py-5" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
        <div className="grid gap-4 min-[420px]:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <Label htmlFor={`${id}-applied`} className="block font-semibold">Applied on</Label>
            <Input id={`${id}-applied`} type="date" value={values.appliedAt} onChange={(event) => edit({ appliedAt: event.target.value })} />
          </div>
          <div className="min-w-0 space-y-2">
            <Label htmlFor={`${id}-follow-up`} className="block font-semibold">Follow up on</Label>
            <Input id={`${id}-follow-up`} type="date" value={values.followUpAt} onChange={(event) => edit({ followUpAt: event.target.value })} />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-resume`} className="block font-semibold">Resume sent</Label>
          {promptForResume && !job.sentResumeId && <p role="status">Which resume did you send? Recording it keeps the exact version, even if you edit the resume later.</p>}
          <select id={`${id}-resume`} className={SELECT} value={values.sentResumeId} onChange={(event) => edit({ sentResumeId: event.target.value })}>
            <option value="">Not recorded</option>
            {job.sentResumeId && !sentIsListed && <option value={job.sentResumeId}>{job.sentResume?.name ?? "Deleted resume"}</option>}
            {builderResumes.length > 0 && <optgroup label="Built in dawn">{builderResumes.map((resume) => <option key={resume.id} value={resume.id}>{resume.name}</option>)}</optgroup>}
            {uploads.length > 0 && <optgroup label="Uploaded">{uploads.map((resume) => <option key={resume.id} value={resume.id}>{resume.name}</option>)}</optgroup>}
          </select>
          {job.sentResumeVersion && values.sentResumeId === saved.sentResumeId && <p className="text-sm text-muted-foreground">Saved as version {job.sentResumeVersion.versionNumber}.</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-notes`} className="block font-semibold">Notes</Label>
          <Textarea id={`${id}-notes`} value={values.notes} maxLength={5000} placeholder="Contact name, interview times, what was discussed..." onChange={(event) => edit({ notes: event.target.value })} className="min-h-24" />
        </div>
        {save.error && <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">{save.error instanceof ApiError ? save.error.message : "Could not save this application."}</p>}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button type="submit" variant="outline" disabled={!changed || save.isPending}>{save.isPending ? "Saving..." : "Save details"}</Button>
          <p role="status" className="text-sm text-muted-foreground">{save.isPending ? "" : changed ? "Not saved yet." : save.isSuccess ? "Saved." : ""}</p>
          {changed && !save.isPending && <button type="button" onClick={() => setConfirmDiscard(true)} className={TEXT_LINK}>Discard changes</button>}
        </div>
      </form>

      <div className="mt-5 flex flex-wrap gap-3">
        <Link to={`/app/jobs/${encodeURIComponent(job.id)}/cover-letter`} className={buttonVariants()}>{job.coverLetter ? "Edit cover letter" : "Write cover letter"}</Link>
        {job.bestCheck && <Link to={`/app/analyses/${job.bestCheck.analysisId}`} className={buttonVariants({ variant: "outline" })}>See the match</Link>}
        <Link to={`/app/check?jobId=${encodeURIComponent(job.id)}`} className={job.bestCheck ? TEXT_LINK : buttonVariants({ variant: "outline" })}>{job.bestCheck ? "Check another resume" : "Check your match"}</Link>
      </div>

      <h3 className="mt-6 font-semibold">Timeline</h3>
      {detail.isLoading ? <p className="mt-2 text-muted-foreground">Loading...</p> : (
        <ol className="mt-2 space-y-1.5">
          {(detail.data?.events ?? []).map((event) => (
            <li key={event.id} className="flex justify-between gap-4"><span>{stageLabel(event.toStatus)}</span><span className="text-muted-foreground">{formatDate(event.createdAt)}</span></li>
          ))}
          <li className="flex justify-between gap-4"><span>Saved</span><span className="text-muted-foreground">{formatDate(job.createdAt)}</span></li>
        </ol>
      )}
      <button type="button" onClick={onRemove} className={cn(TEXT_LINK, "mt-3 font-medium text-muted-foreground hover:text-danger")}>Remove this job</button>
      <ConfirmDialog
        open={confirmDiscard}
        fallbackFocusId={`${id}-notes`}
        title="Discard your changes?"
        description="The details of this application go back to what you last saved."
        confirmLabel="Discard changes"
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={() => { setConfirmDiscard(false); save.reset(); onDraftChange(undefined); }}
      />
    </aside>
  );
}
