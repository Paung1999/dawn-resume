import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Edit3, Eye, FileText, Plus, Trash2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function ResumesPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const resumes = useQuery({ queryKey: ["resumes"], queryFn: api.listResumes });
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [templateKey, setTemplateKey] = useState("classic");
  const [error, setError] = useState("");
  const [pendingDelete, setPendingDelete] = useState<{ id: string; name: string } | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: () => api.createResume({
      name,
      templateKey,
      contentJson: {
        contact: { name: "" },
        summary: "",
        experience: [],
        education: [],
        skills: [],
        projects: [],
        certifications: [],
        awards: [],
        languages: []
      }
    }),
    onSuccess: (resume) => {
      queryClient.invalidateQueries({ queryKey: ["resumes"] });
      setShowCreate(false);
      setName("");
      setTemplateKey("classic");
      navigate("/app/resumes/" + resume.id);
    },
    onError: (caught) => setError(caught instanceof ApiError ? caught.message : "Could not create resume.")
  });

  const remove = useMutation({
    mutationFn: (resumeId: string) => api.deleteResume(resumeId),
    onSuccess: async (_, resumeId) => {
      queryClient.setQueryData<typeof resumes.data>(["resumes"], (current) => current?.filter((resume) => resume.id !== resumeId));
      await queryClient.invalidateQueries({ queryKey: ["resumes"] });
    },
    onError: (caught) => setError(caught instanceof ApiError ? caught.message : "Could not remove this resume."),
    onSettled: () => {
      setDeletingId(null);
      setPendingDelete(null);
    }
  });

  function handleDelete(resumeId: string, name: string) {
    setPendingDelete({ id: resumeId, name });
  }

  function confirmDelete() {
    if (!pendingDelete) return;
    setError("");
    setDeletingId(pendingDelete.id);
    remove.mutate(pendingDelete.id);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div><p className="eyebrow">Library</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Your resumes</h1><p className="mt-2 text-muted-foreground">Keep your strongest version close, then tailor it with intention.</p></div>
        <Button onClick={() => setShowCreate((value) => !value)}><Plus className="h-4 w-4" /> New resume</Button>
      </div>

      {showCreate && (
        <Card className="border-teal-200 bg-teal-50/40">
          <CardHeader><CardTitle>Create a first draft</CardTitle><CardDescription>Choose a starting layout, then fill the resume out one section at a time.</CardDescription></CardHeader>
          <CardContent>
            <form className="grid gap-5 md:grid-cols-2" onSubmit={(event) => { event.preventDefault(); setError(""); create.mutate(); }}>
              <div className="space-y-2"><Label htmlFor="resume-name">Resume name</Label><Input id="resume-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Senior product engineer — 2026" required /><p className="text-xs text-muted-foreground">This is an internal label; your public name is entered in Contact.</p></div>
              <div className="space-y-2"><Label htmlFor="resume-template">Starting template</Label><select id="resume-template" value={templateKey} onChange={(event) => setTemplateKey(event.target.value)} className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"><option value="classic">Classic — ATS-safe</option><option value="modern">Modern — teal accent</option><option value="editorial">Editorial — serif details</option></select><p className="text-xs text-muted-foreground">You can change this anytime in the builder.</p></div>
              {error && <p className="md:col-span-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
              <div className="flex justify-end gap-2 md:col-span-2"><Button type="button" variant="ghost" onClick={() => setShowCreate(false)}>Cancel</Button><Button disabled={create.isPending}>{create.isPending ? "Creating..." : "Open builder"}</Button></div>
            </form>
          </CardContent>
        </Card>
      )}

      {resumes.isLoading ? <p className="text-sm text-muted-foreground">Loading resumes...</p> :
        resumes.data?.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {resumes.data.map((resume) => {
              const uploaded = resume.sourceType === "IMPORTED";
              return (
              <Card key={resume.id} className="h-full transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md">
                <Link to={"/app/resumes/" + resume.id} className="block"><CardHeader><div className="flex items-start justify-between gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100"><FileText className="h-5 w-5 text-slate-700" /></div><Badge className={uploaded ? "border-slate-200 bg-slate-50 text-slate-700" : "border-teal-200 bg-teal-50 text-teal-800"}>{uploaded ? "UPLOADED" : "DAWN BUILDER"}</Badge></div><CardTitle className="mt-5">{resume.name}</CardTitle><CardDescription>Updated {formatDate(resume.updatedAt)}</CardDescription></CardHeader></Link>
                <CardContent><div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2 text-sm text-teal-700">{uploaded ? <Eye className="h-4 w-4" /> : <Edit3 className="h-4 w-4" />} {uploaded ? "View resume" : "Edit & tailor"}</div><Button type="button" variant="ghost" size="sm" className="shrink-0 text-slate-500 hover:bg-red-50 hover:text-red-700" aria-label={`Remove ${resume.name}`} disabled={deletingId === resume.id} onClick={() => handleDelete(resume.id, resume.name)}>{deletingId === resume.id ? "Removing..." : <Trash2 className="h-4 w-4" />}</Button></div></CardContent>
              </Card>
              );
            })}
          </div>
        ) : <Card><CardContent className="py-16 text-center"><FileText className="mx-auto h-8 w-8 text-slate-400" /><p className="mt-4 font-medium">No resumes yet</p><p className="mt-1 text-sm text-muted-foreground">Create a first draft to begin your dawn workspace.</p><Button className="mt-5" onClick={() => setShowCreate(true)}>Create a resume</Button></CardContent></Card>}
      <ConfirmDialog open={Boolean(pendingDelete)} title="Remove this resume?" description={pendingDelete ? `“${pendingDelete.name}” and its saved analyses and resume checks will be permanently removed.` : ""} confirmLabel="Remove resume" pending={remove.isPending} onCancel={() => setPendingDelete(null)} onConfirm={confirmDelete} />
    </div>
  );
}
