import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Download, Eye, FileCheck2, FileText, Loader2, WandSparkles } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { api, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import { ResumeDocumentPreview } from "@/components/resume-document-preview";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function UploadedResumePage({ resumeId }: { resumeId: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const [showImportConfirm, setShowImportConfirm] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const preview = useQuery({
    queryKey: ["resume-preview", resumeId],
    queryFn: () => api.getResumePreview(resumeId),
    enabled: Boolean(resumeId)
  });

  const convert = useMutation({
    mutationFn: () => api.convertResumeToBuilder(resumeId),
    onSuccess: async (resume) => {
      setShowImportConfirm(false);
      await queryClient.invalidateQueries({ queryKey: ["resumes"] });
      navigate(`/app/resumes/${resume.id}`);
    },
    onError: (caught) => setError(caught instanceof ApiError ? caught.message : "Could not import this resume into the builder.")
  });

  async function downloadOriginal() {
    if (!preview.data?.file) return;
    setError("");
    setDownloading(true);
    try {
      const blob = await api.getResumeSourceFile(resumeId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = preview.data.file.fileName;
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      window.setTimeout(() => {
        link.remove();
        URL.revokeObjectURL(url);
      }, 1000);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not download the original resume.");
    } finally {
      setDownloading(false);
    }
  }

  if (preview.isLoading) return <div className="flex min-h-64 items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin text-teal-600" /> Loading uploaded resume...</div>;
  if (preview.isError || !preview.data) return <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">This uploaded resume could not be loaded.</div>;

  const { resume, file } = preview.data;
  const hasOriginalFile = Boolean(file);

  return (
    <div className="space-y-6">
      <Link to="/app/resumes" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-slate-950"><ArrowLeft className="h-4 w-4" /> Back to Resume Library</Link>

      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3"><p className="eyebrow">Uploaded resume</p><Badge className="border-slate-200 bg-slate-50 text-slate-700">UPLOADED</Badge></div>
          <h1 className="mt-2 truncate text-3xl font-semibold tracking-tight sm:text-4xl">{resume.name}</h1>
          <p className="mt-2 text-sm text-muted-foreground">Uploaded {formatDate(resume.createdAt)}{file ? ` · ${file.format} · ${formatBytes(file.sizeBytes)}` : ""}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={downloadOriginal} disabled={!hasOriginalFile || downloading}>{downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}{downloading ? "Downloading..." : "Download"}</Button>
          <Link to={`/app/check?resumeId=${encodeURIComponent(resumeId)}`}><Button variant="outline"><Eye className="h-4 w-4" /> ATS Check</Button></Link>
          <Link to={`/app/checker?resumeId=${encodeURIComponent(resumeId)}`}><Button variant="outline"><FileCheck2 className="h-4 w-4" /> Resume Check</Button></Link>
          <Button onClick={() => { setError(""); setShowImportConfirm(true); }} disabled={!hasOriginalFile || convert.isPending}><WandSparkles className="h-4 w-4" /> Import to Builder</Button>
        </div>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <Card className="overflow-hidden">
          <CardHeader className="border-b bg-white/80"><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-teal-700"><Eye className="h-4 w-4" /> Original document</div><CardTitle className="mt-2">View your uploaded resume</CardTitle><CardDescription>The original file stays unchanged. This is not the Builder preview.</CardDescription></CardHeader>
          <CardContent className="p-0">{hasOriginalFile ? <ResumeDocumentPreview resumeId={resumeId} data={preview.data} /> : <div className="flex min-h-64 flex-col items-center justify-center px-6 text-center"><FileText className="h-8 w-8 text-slate-400" /><p className="mt-3 font-medium">Original file unavailable</p><p className="mt-1 text-sm text-muted-foreground">The saved extracted text is still available to the checkers.</p></div>}</CardContent>
        </Card>

        <Card className="xl:sticky xl:top-6"><CardHeader><CardTitle>Resume details</CardTitle><CardDescription>Source information for this saved upload.</CardDescription></CardHeader><CardContent className="space-y-4 text-sm"><div><p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">File</p><p className="mt-1 font-medium">{file?.fileName || "Unavailable"}</p></div><div><p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Type</p><p className="mt-1 font-medium">{file?.format || "Unknown"}</p></div><div><p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Uploaded</p><p className="mt-1 font-medium">{formatDate(resume.createdAt)}</p></div><div className="rounded-xl bg-teal-50 p-3 text-xs leading-5 text-teal-900">Importing creates a separate editable Builder resume. Your original upload remains available here.</div></CardContent></Card>
      </div>

      <ConfirmDialog open={showImportConfirm} title="Import a copy into Builder?" description="dawn will extract the information it can identify and create a separate editable resume. Your original uploaded document will remain unchanged." confirmLabel="Import to Builder" pendingLabel="Importing..." confirmVariant="default" pending={convert.isPending} onCancel={() => setShowImportConfirm(false)} onConfirm={() => convert.mutate()} />
    </div>
  );
}
