import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, ChevronDown, ChevronUp, FilePenLine, FileText, Plus, Trash2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { getTemplateDef } from "@/lib/template-registry";
import type { ResumeSummary } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

const COLLAPSED_COUNT = 5;

function resumeDetail(resume: ResumeSummary) {
  const edited = `Edited ${formatDate(resume.updatedAt)}`;
  return resume.templateKey ? `${getTemplateDef(resume.templateKey).name} template · ${edited}` : edited;
}

export function DashboardResumes() {
  const queryClient = useQueryClient();
  const resumes = useQuery({ queryKey: ["builder-resumes"], queryFn: api.listBuilderResumes });
  const [showAll, setShowAll] = useState(false);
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
  const visible = showAll ? all : all.slice(0, COLLAPSED_COUNT);
  const hiddenCount = all.length - COLLAPSED_COUNT;

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-4">
        <div>
          <CardTitle>Your resumes</CardTitle>
          <CardDescription className="mt-1">
            {all.length <= COLLAPSED_COUNT
              ? "Pick up a builder draft where you left off."
              : showAll
                ? `All ${all.length} drafts, most recently edited first.`
                : `Your ${COLLAPSED_COUNT} most recently edited drafts, out of ${all.length}.`}
          </CardDescription>
        </div>
        <Link id="dashboard-new-resume" to="/app/resumes/new" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "shrink-0")}>
          <Plus className="h-4 w-4" aria-hidden="true" /> New resume
        </Link>
      </CardHeader>
      <CardContent>
        {deleteError && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
            <p>{deleteError}</p>
            <Button type="button" variant="ghost" size="sm" onClick={() => setDeleteError("")}>Dismiss</Button>
          </div>
        )}

        {resumes.isLoading ? <p className="text-sm text-muted-foreground">Loading your resumes...</p> :
          resumes.isError ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-danger-border bg-danger-soft p-6 text-center" role="alert">
              <p className="text-sm text-danger">Could not load your resumes.</p>
              <Button type="button" variant="outline" size="sm" disabled={resumes.isFetching} onClick={() => void resumes.refetch()}>
                {resumes.isFetching ? "Retrying..." : "Retry"}
              </Button>
            </div>
          ) : all.length ? (
            <>
              <ul id="dashboard-resume-list" className="divide-y">
                {visible.map((resume) => {
                  const detail = resumeDetail(resume);
                  return (
                    <li key={resume.id} className="flex items-center gap-2">
                      <Link to={`/app/resumes/${resume.id}/build/heading`} className="flex min-w-0 flex-1 items-center justify-between gap-4 rounded-xl px-2 py-3 hover:bg-surface-muted">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted"><FileText className="h-4 w-4 text-muted-foreground" aria-hidden="true" /></div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{resume.name}</p>
                            <p className="truncate text-xs text-muted-foreground">{detail}</p>
                          </div>
                        </div>
                        <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-brand">Continue <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></span>
                      </Link>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="shrink-0 text-muted-foreground hover:bg-danger-soft hover:text-danger"
                        aria-label={`Delete ${resume.name}, ${detail}`}
                        disabled={remove.isPending && pendingDelete?.id === resume.id}
                        onClick={() => { setDeleteError(""); setPendingDelete(resume); }}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </li>
                  );
                })}
              </ul>
              {hiddenCount > 0 && (
                <div className="mt-3 flex justify-center border-t pt-3">
                  <Button type="button" variant="ghost" size="sm" aria-expanded={showAll} aria-controls="dashboard-resume-list" onClick={() => setShowAll((value) => !value)}>
                    {showAll ? <><ChevronUp className="h-4 w-4" aria-hidden="true" /> Show fewer</> : <><ChevronDown className="h-4 w-4" aria-hidden="true" /> See all {all.length} resumes</>}
                  </Button>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-2xl border border-dashed p-8 text-center">
              <FilePenLine className="mx-auto h-6 w-6 text-brand" aria-hidden="true" />
              <p className="mt-3 font-medium">No resumes yet</p>
              <p className="mt-1 text-sm text-muted-foreground">Choose a template and dawn will guide you through each section.</p>
              <Link to="/app/resumes/new" className={cn(buttonVariants({ size: "sm" }), "mt-4")}>Build your first resume</Link>
            </div>
          )}
      </CardContent>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        fallbackFocusId="dashboard-new-resume"
        title="Delete this resume?"
        description={pendingDelete ? `“${pendingDelete.name}” will be removed from your resumes and you won't be able to open it again.` : ""}
        confirmLabel="Delete resume"
        pendingLabel="Deleting..."
        pending={remove.isPending}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => { if (pendingDelete) remove.mutate(pendingDelete.id); }}
      />
    </Card>
  );
}
