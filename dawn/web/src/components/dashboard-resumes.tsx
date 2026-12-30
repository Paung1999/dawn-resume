import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
import { findResumes, RESUME_SORTS, templateName, type ResumeSort } from "@/lib/resume-list";
import type { ResumeSummary } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { SELECT } from "@/components/builder-stage-layout";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TemplateThumbnail } from "@/components/template-gallery";

const COLLAPSED_COUNT = 3;
/** A shorter list is quicker to look through than to search. */
const SEARCH_FROM = 7;
const TEXT_ACTION = "inline-flex min-h-11 items-center rounded font-semibold text-brand underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function editedLabel(updatedAt: string) {
  return new Date(updatedAt).toDateString() === new Date().toDateString() ? "Edited today" : `Edited ${formatDate(updatedAt)}`;
}

/** The resume's first page. The list has no content, so each card loads its own once it is near the screen. */
function ResumeThumbnail({ resume }: { resume: ResumeSummary }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || near) return;
    const observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) setNear(true); }, { rootMargin: "200px" });
    observer.observe(frame);
    return () => observer.disconnect();
  }, [near]);
  // Kept apart from the builder's own "builder-resume" cache, which holds the draft being edited.
  const full = useQuery({ queryKey: ["resume-thumbnail", resume.id, resume.updatedAt], queryFn: () => api.getBuilderResume(resume.id), staleTime: Infinity, enabled: near });
  return (
    <div ref={frameRef} className="w-32 shrink-0">
      {full.data
        ? <TemplateThumbnail content={full.data.content} layout={full.data.layout} />
        : <div aria-hidden="true" className={cn("w-full border bg-white", full.isLoading && "animate-pulse")} style={{ aspectRatio: "210 / 297" }} />}
    </div>
  );
}

export function DashboardResumes() {
  const queryClient = useQueryClient();
  const resumes = useQuery({ queryKey: ["builder-resumes"], queryFn: api.listBuilderResumes });
  const [showAll, setShowAll] = useState(false);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<ResumeSort>("newest");
  const searchRef = useRef<HTMLInputElement>(null);
  const [pendingDelete, setPendingDelete] = useState<ResumeSummary | null>(null);
  const [deleteError, setDeleteError] = useState("");

  const remove = useMutation({
    mutationFn: (resumeId: string) => api.deleteBuilderResume(resumeId),
    onSuccess: async (_, resumeId) => {
      setDeleteError("");
      queryClient.setQueryData<ResumeSummary[]>(["builder-resumes"], (current) => current?.filter((resume) => resume.id !== resumeId));
      queryClient.removeQueries({ queryKey: ["builder-resume", resumeId] });
      await queryClient.invalidateQueries({ queryKey: ["builder-resumes"] });
    },
    onError: (caught) => setDeleteError(caught instanceof ApiError ? caught.message : "Could not delete this resume. Try again."),
    onSettled: () => setPendingDelete(null)
  });

  const all = resumes.data ?? [];
  const searchable = showAll && all.length >= SEARCH_FROM;
  const visible = searchable ? findResumes(all, search, sort) : showAll ? all : all.slice(0, COLLAPSED_COUNT);
  const toggleAll = () => { setShowAll((value) => !value); setSearch(""); setSort("newest"); };

  return (
    <section aria-labelledby="dashboard-resumes-heading">
      <div className="flex min-h-11 items-center justify-between gap-4 border-b border-foreground pb-1.5">
        {/* Focus lands here after a resume is deleted, because its Delete button is gone. */}
        <h2 id="dashboard-resumes-heading" tabIndex={-1} className="text-[1.375rem] font-semibold leading-tight focus:outline-none">Your resumes</h2>
        {all.length > COLLAPSED_COUNT && (
          <button type="button" aria-expanded={showAll} aria-controls="dashboard-resume-list" onClick={toggleAll} className={TEXT_ACTION}>
            {showAll ? "Show fewer" : `See all ${all.length}`}
          </button>
        )}
      </div>

      {deleteError && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-control bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
          <p>{deleteError}</p>
          <Button type="button" variant="ghost" size="sm" onClick={() => setDeleteError("")}>Dismiss</Button>
        </div>
      )}

      {resumes.isLoading ? <p className="mt-4 text-muted-foreground">Loading your resumes...</p> :
        resumes.isError ? (
          <div className="mt-3 space-y-3" role="alert">
            <p className="text-danger">Could not load your resumes.</p>
            <Button type="button" variant="outline" size="sm" disabled={resumes.isFetching} onClick={() => void resumes.refetch()}>
              {resumes.isFetching ? "Retrying..." : "Retry"}
            </Button>
          </div>
        ) : all.length ? (
          <div id="dashboard-resume-list">
            {searchable && (
              <div role="search" aria-labelledby="dashboard-resumes-heading" className="mt-5">
                <div className="grid gap-4 sm:grid-cols-[minmax(0,24rem)_13rem]">
                  <div className="space-y-2">
                    <Label htmlFor="resume-search" className="block">Search by name or template</Label>
                    <Input ref={searchRef} id="resume-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} autoComplete="off" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="resume-sort" className="block">Sort by</Label>
                    <select id="resume-sort" className={SELECT} value={sort} onChange={(event) => setSort(event.target.value as ResumeSort)}>
                      {RESUME_SORTS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                  </div>
                </div>
                <p role="status" className={search.trim() ? "mt-3 break-words text-muted-foreground" : "sr-only"}>
                  {search.trim() && (visible.length ? `${visible.length} of ${all.length} resumes` : `No resumes match “${search.trim()}”.`)}
                </p>
                {visible.length === 0 && <button type="button" className={TEXT_ACTION} onClick={() => { setSearch(""); searchRef.current?.focus(); }}>Clear search</button>}
              </div>
            )}
            <ul className="mt-6 grid gap-x-10 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
              {visible.map((resume) => {
                const edited = editedLabel(resume.updatedAt);
                return (
                  <li key={resume.id} className="flex min-w-0 gap-5">
                    <ResumeThumbnail resume={resume} />
                    <div className="min-w-0">
                      <h3 className="break-words text-lg font-semibold leading-snug">{resume.name}</h3>
                      <p className="mt-0.5 text-muted-foreground">{edited}</p>
                      {resume.templateKey && <p className="text-muted-foreground">{templateName(resume)} template</p>}
                      <div className="mt-1 flex flex-col items-start">
                        <Link to={`/app/resumes/${resume.id}/build/heading`} aria-label={`Edit ${resume.name}`} className={TEXT_ACTION}>Edit</Link>
                        <Link to={`/app/check?resumeId=${encodeURIComponent(resume.id)}`} aria-label={`Check ${resume.name}`} className={TEXT_ACTION}>Check</Link>
                        <button
                          type="button"
                          aria-label={`Delete ${resume.name}, ${edited}`}
                          disabled={remove.isPending && pendingDelete?.id === resume.id}
                          onClick={() => { setDeleteError(""); setPendingDelete(resume); }}
                          className={cn(TEXT_ACTION, "font-medium text-muted-foreground no-underline hover:text-danger")}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <div className="mt-3">
            <p className="text-muted-foreground">No resumes yet. Choose a template and dawn will guide you through each section.</p>
            <Link to="/app/resumes/new" className={cn(buttonVariants({ variant: "outline" }), "mt-4")}>Build your first resume</Link>
          </div>
        )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        fallbackFocusId="dashboard-resumes-heading"
        title="Delete this resume?"
        description={pendingDelete ? `“${pendingDelete.name}” will be removed from your resumes and you won't be able to open it again.` : ""}
        confirmLabel="Delete resume"
        pendingLabel="Deleting..."
        pending={remove.isPending}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => { if (pendingDelete) remove.mutate(pendingDelete.id); }}
      />
    </section>
  );
}
