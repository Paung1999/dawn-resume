import { useState, type ChangeEvent } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
import type { ResumePreview, ResumeSummary } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";
import { FormError } from "@/components/form-error";
import { Button, buttonVariants } from "@/components/ui/button";

const COLLAPSED_COUNT = 4;
const ACCEPT = ".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain";
const TEXT_LINK = "inline-flex min-h-11 items-center rounded font-semibold text-brand underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

type CheckResumePickerProps = {
  resumes: ResumeSummary[];
  loading: boolean;
  /** While a check is starting. */
  disabled: boolean;
  failed: boolean;
  onRetry: () => void;
  selected: ResumeSummary | undefined;
  preview: UseQueryResult<ResumePreview>;
  onSelect: (resumeId: string) => void;
};

/** The resume part of a check: resumes made in dawn and uploads in one list, newest first, and a way to add a file. */
export function CheckResumePicker({ resumes, loading, disabled, failed, onRetry, selected, preview, onSelect }: CheckResumePickerProps) {
  const queryClient = useQueryClient();
  const [showAll, setShowAll] = useState(false);
  const upload = useMutation({
    mutationFn: (file: File) => api.uploadResume(file),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["resumes"] });
      onSelect(result.resume.id);
    }
  });

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Lets the same file be chosen again after a failed upload.
    event.target.value = "";
    if (file) upload.mutate(file);
  }

  // The chosen resume stays visible when the list is short.
  const first = resumes.slice(0, COLLAPSED_COUNT);
  const visible = showAll || !selected || first.includes(selected) ? (showAll ? resumes : first) : [...first, selected];
  const text = preview.data?.preview.text.trim();

  return (
    <fieldset className="min-w-0" disabled={disabled}>
      <legend className="mb-3 text-[1.375rem] font-semibold leading-tight">Resume</legend>
      {loading ? <p className="border-t border-foreground pt-3 text-muted-foreground">Loading your resumes...</p> : (
        <>
          {failed && (
            <div className="mb-3 flex flex-wrap items-center gap-3" role="alert">
              <p className="text-danger">Could not load all of your resumes.</p>
              <Button type="button" variant="outline" size="sm" onClick={onRetry}>Retry</Button>
            </div>
          )}
          {resumes.length > 0 ? (
            <div id="check-resume-list" className={cn("border-t border-foreground", showAll && "max-h-[26rem] overflow-y-auto [scrollbar-width:thin]")}>
              {visible.map((resume) => (
                <label key={resume.id} className={cn("flex min-h-[3.625rem] cursor-pointer items-center gap-3.5 border-b px-3 py-2 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-ring", resume.id === selected?.id ? "bg-secondary" : "hover:bg-surface-muted")}>
                  <input type="radio" name="check-resume" value={resume.id} checked={resume.id === selected?.id} onChange={() => onSelect(resume.id)} className="h-5 w-5 shrink-0 accent-[hsl(var(--brand))] focus:outline-none" />
                  <span className="min-w-0 flex-1 break-words font-semibold">{resume.name}</span>
                  <span className="shrink-0 text-right text-[0.9375rem] leading-snug text-muted-foreground">
                    <span className="block">{resume.sourceType === "BUILDER" ? "Made in dawn" : "Uploaded"}</span>
                    <span className="block text-sm">{formatDate(resume.updatedAt)}</span>
                  </span>
                </label>
              ))}
            </div>
          ) : !failed && <p className="border-t border-foreground pt-3 text-muted-foreground">No resumes yet. Upload a file, or <Link to="/app/resumes/new" className="font-semibold text-brand underline underline-offset-4 hover:text-foreground">build one in dawn</Link>.</p>}
        </>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-3.5 gap-y-2">
        <label className={cn(buttonVariants({ variant: "outline" }), "relative cursor-pointer overflow-hidden text-base has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring", upload.isPending && "cursor-wait opacity-60")}>
          {upload.isPending ? "Reading your resume..." : "Upload a file"}
          <input type="file" accept={ACCEPT} disabled={upload.isPending} onChange={handleFile} aria-describedby={upload.error ? "check-upload-error check-upload-help" : "check-upload-help"} className="absolute inset-0 w-full cursor-pointer opacity-0" />
        </label>
        <span id="check-upload-help" className="text-muted-foreground">PDF, DOCX or TXT, up to 10 MB</span>
        {resumes.length > COLLAPSED_COUNT && <button type="button" aria-expanded={showAll} aria-controls="check-resume-list" onClick={() => setShowAll((value) => !value)} className={cn(TEXT_LINK, "ml-auto")}>{showAll ? "Show fewer" : `Show all ${resumes.length}`}</button>}
      </div>
      <FormError id="check-upload-error" className="mt-3 text-sm">{upload.error && (upload.error instanceof ApiError ? upload.error.message : "Could not upload this resume.")}</FormError>

      {selected && preview.isError && (
        <div className="mt-3 flex flex-wrap items-center gap-3" role="alert">
          <p className="text-danger">Could not open this resume.</p>
          <Button type="button" variant="outline" size="sm" disabled={preview.isFetching} onClick={() => void preview.refetch()}>{preview.isFetching ? "Retrying..." : "Retry"}</Button>
        </div>
      )}
      {selected && preview.data && (
        <>
          {!text && <p role="alert" className="mt-3 text-warning">{selected.sourceType === "BUILDER" ? "This resume is empty. Add some content before checking it." : "dawn could not read any text in this file. Try a PDF or DOCX with text you can select."}</p>}
          {Boolean(preview.data.file?.warnings?.length) && <ul className="mt-3 space-y-1 text-warning">{preview.data.file!.warnings!.map((warning) => <li key={warning}>{warning}</li>)}</ul>}
          <div className="mt-2 flex flex-wrap items-start gap-x-6">
            {text && (
              <details className="min-w-0 open:basis-full">
                <summary className={cn(TEXT_LINK, "cursor-pointer")}>Show the text dawn reads</summary>
                <pre tabIndex={0} aria-label="Text dawn reads" className="mb-2 mt-1 max-h-72 overflow-auto whitespace-pre-wrap break-words border bg-card p-4 font-sans text-sm leading-6">{text}</pre>
              </details>
            )}
            <Link to={selected.sourceType === "BUILDER" ? `/app/resumes/${selected.id}/build/heading` : `/app/resumes/import/${encodeURIComponent(selected.id)}`} className={TEXT_LINK}>Edit in Builder</Link>
          </div>
        </>
      )}
    </fieldset>
  );
}
