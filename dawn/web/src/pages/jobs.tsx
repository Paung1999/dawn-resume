import { useState } from "react";
import { usePageTitle } from "@/lib/use-page-title";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BriefcaseBusiness, Plus, Trash2, WandSparkles } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function JobsPage() {
  usePageTitle("Job descriptions");
  const queryClient = useQueryClient();
  const jobs = useQuery({ queryKey: ["jobs"], queryFn: api.listJobs });
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [sourceText, setSourceText] = useState("");
  const [error, setError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [pendingDelete, setPendingDelete] = useState<{ id: string; title: string } | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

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
      queryClient.setQueryData<typeof jobs.data>(["jobs"], (current) => current?.filter((job) => job.id !== jobId));
      await queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: (caught) => setDeleteError(caught instanceof ApiError ? caught.message : "Could not remove this job description."),
    onSettled: () => {
      setDeletingId(null);
      setPendingDelete(null);
    }
  });

  function handleDelete(jobId: string, title: string) {
    setPendingDelete({ id: jobId, title });
  }

  function confirmDelete() {
    if (!pendingDelete) return;
    setError("");
    setDeleteError("");
    setDeletingId(pendingDelete.id);
    remove.mutate(pendingDelete.id);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div><p className="eyebrow">Target roles</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Job descriptions</h1><p className="mt-2 text-muted-foreground">Save the roles you care about, then compare your resume against the real language.</p></div>
        <Button id="add-job-description-button" onClick={() => setShowCreate((value) => !value)}><Plus className="h-4 w-4" /> Add job description</Button>
      </div>

      {showCreate && (
        <Card className="border-brand-border bg-accent/40">
          <CardHeader><CardTitle>Save a job description</CardTitle><CardDescription>Paste the full description for the most useful analysis.</CardDescription></CardHeader>
          <CardContent>
            <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); setError(""); create.mutate(); }}>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2"><Label htmlFor="job-title">Role title</Label><Input id="job-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Senior product engineer" required /></div>
                <div className="space-y-2"><Label htmlFor="job-company">Company <span className="text-muted-foreground">(optional)</span></Label><Input id="job-company" value={company} onChange={(event) => setCompany(event.target.value)} placeholder="Bright Pixel" /></div>
              </div>
              <div className="space-y-2"><Label htmlFor="job-description">Job description</Label><Textarea className="min-h-56" id="job-description" value={sourceText} onChange={(event) => setSourceText(event.target.value)} placeholder="Paste the responsibilities, qualifications, and skills..." minLength={30} required /></div>
              {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
              <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setShowCreate(false)}>Cancel</Button><Button disabled={create.isPending}>{create.isPending ? "Saving..." : "Save job description"}</Button></div>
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

      {jobs.isLoading ? <p className="text-sm text-muted-foreground">Loading job descriptions...</p> :
        jobs.isError ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-danger-border bg-danger-soft p-6 text-center" role="alert">
            <p className="text-sm text-danger">Could not load job descriptions.</p>
            <Button type="button" variant="outline" size="sm" disabled={jobs.isFetching} onClick={() => void jobs.refetch()}>
              {jobs.isFetching ? "Retrying..." : "Retry"}
            </Button>
          </div>
        ) : jobs.data?.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {jobs.data.map((job) => (
              <Card key={job.id}>
                <CardHeader><div className="flex items-start justify-between gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-muted"><BriefcaseBusiness className="h-5 w-5 text-subtle" /></div><p className="text-xs text-muted-foreground">{formatDate(job.updatedAt)}</p></div><CardTitle className="mt-5">{job.title}</CardTitle><CardDescription>{job.company || "Company not specified"}</CardDescription></CardHeader>
                <CardContent><p className="line-clamp-3 text-sm leading-6 text-muted-foreground">{job.sourceText}</p><div className="mt-5 flex items-center justify-between gap-3"><div className="flex items-center gap-2 text-sm text-brand"><WandSparkles className="h-4 w-4" /> Ready for AI comparison</div><Button type="button" variant="ghost" size="sm" className="shrink-0 text-muted-foreground hover:bg-danger-soft hover:text-danger" aria-label={`Remove ${job.title}`} disabled={deletingId === job.id} onClick={() => handleDelete(job.id, job.title)}>{deletingId === job.id ? "Removing..." : <Trash2 className="h-4 w-4" />}</Button></div></CardContent>
              </Card>
            ))}
          </div>
        ) : <Card><CardContent className="py-16 text-center"><BriefcaseBusiness className="mx-auto h-8 w-8 text-muted-foreground" /><p className="mt-4 font-medium">No job descriptions yet</p><p className="mt-1 text-sm text-muted-foreground">Save one to run a tailored ATS check.</p><Button className="mt-5" onClick={() => setShowCreate(true)}>Add a job description</Button></CardContent></Card>}
      <ConfirmDialog open={Boolean(pendingDelete)} fallbackFocusId="add-job-description-button" title="Remove this job description?" description={pendingDelete ? `“${pendingDelete.title}” and analyses that used this job description will be permanently removed.` : ""} confirmLabel="Remove job" pending={remove.isPending} onCancel={() => setPendingDelete(null)} onConfirm={confirmDelete} />
    </div>
  );
}
