import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Check, Copy, Download, FileText, Info, Loader2, Save, Sparkles, Trash2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { forgetSavedDraft, keepDraft, readDraft } from "@/lib/drafts";
import { usePageTitle } from "@/lib/use-page-title";
import { downloadBlob } from "@/lib/utils";
import type { CoverLetter, CoverLetterDraft, CoverLetterSender } from "@/lib/types";
import { CoverLetterPaper } from "@/components/cover-letter-paper";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Label } from "@/components/ui/label";
import { SELECT } from "@/components/builder-stage-layout";
import { BackLink, PAGE_TITLE } from "@/components/page-layout";
import { Textarea } from "@/components/ui/textarea";

const MAX_LENGTH = 8000;
const DEFAULT_SENDER: CoverLetterSender = { name: "", contactLine: "", typographyKey: "inter", accentColor: "navy" };

/** What the editor holds, and what a kept draft stores. */
type LetterText = { body: string; resumeId: string };

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

function DraftSource({ draft }: { draft: CoverLetterDraft }) {
  return (
    <div className="space-y-2">
      {draft.source === "provider"
        ? <Badge className="w-fit border-brand-border bg-accent text-accent-foreground"><Sparkles className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />Drafted with AI from your resume</Badge>
        : <Badge className="w-fit border-border bg-surface-muted text-muted-foreground"><FileText className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />Started from dawn's template</Badge>}
      {draft.notice && <p className="flex items-start gap-2 border-l-[3px] border-warning bg-warning-soft p-3 text-warning"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{draft.notice}</p>}
      {draft.removedSentences > 0 && <p className="flex items-start gap-2 bg-secondary p-3 text-muted-foreground"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />dawn removed {draft.removedSentences} sentence{draft.removedSentences === 1 ? "" : "s"} that mentioned details not in your resume.</p>}
    </div>
  );
}

function CoverLetterEditor({ jobId, job, letter, suggestedResumeId }: {
  jobId: string;
  job: { title: string; company?: string | null };
  letter: CoverLetter | null;
  suggestedResumeId: string | null;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const uploads = useQuery({ queryKey: ["resumes"], queryFn: api.listResumes });
  const builderResumes = useQuery({ queryKey: ["builder-resumes"], queryFn: api.listBuilderResumes });
  const startingResumeId = letter?.resumeId ?? suggestedResumeId ?? "";
  // Edits from an earlier visit that were never saved.
  const [kept] = useState(() => readDraft<LetterText>("cover-letter", jobId));
  const [resumeId, setResumeId] = useState(kept?.resumeId ?? startingResumeId);
  const [body, setBody] = useState(kept?.body ?? letter?.body ?? "");
  const [savedBody, setSavedBody] = useState(letter?.body ?? "");
  // With no letter yet, the suggested resume is only a starting point, not a change to save.
  const [savedResumeId, setSavedResumeId] = useState(letter ? letter.resumeId ?? "" : startingResumeId);
  const [hasSaved, setHasSaved] = useState(Boolean(letter));
  const [lastDraft, setLastDraft] = useState<CoverLetterDraft | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const dirty = body !== savedBody || resumeId !== savedResumeId;
  const [restored, setRestored] = useState(Boolean(kept) && dirty);

  /** Changes the letter, and keeps the change in this browser until it is saved. */
  const edit = (change: Partial<LetterText>) => {
    const next = { body, resumeId, ...change };
    setBody(next.body);
    setResumeId(next.resumeId);
    keepDraft("cover-letter", jobId, next.body !== savedBody || next.resumeId !== savedResumeId ? next : undefined);
  };

  const sender = useQuery({
    queryKey: ["cover-letter-sender", jobId, resumeId],
    queryFn: () => api.getCoverLetterSender(jobId, resumeId),
    enabled: Boolean(resumeId)
  });

  // Warn before closing the tab: a kept draft is only in this browser, not in the account.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const draft = useMutation({
    mutationFn: () => api.draftCoverLetter(jobId, resumeId),
    onSuccess: (result) => { edit({ body: result.body }); setLastDraft(result); setCopied(false); }
  });
  const save = useMutation({
    mutationFn: (sent: LetterText) => api.saveCoverLetter(jobId, { body: sent.body, resumeId: sent.resumeId || null }),
    onSuccess: (saved, sent) => {
      setSavedBody(saved.body);
      // Anything typed while saving stays, as a new unsaved change.
      setBody((current) => current === sent.body ? saved.body : current);
      setSavedResumeId(saved.resumeId ?? "");
      setHasSaved(true);
      setRestored(false);
      forgetSavedDraft("cover-letter", jobId, sent);
      void queryClient.invalidateQueries({ queryKey: ["jobs"] });
      // Updated in place, so someone who leaves while saving comes back to the new text, not the old one.
      queryClient.setQueryData<Awaited<ReturnType<typeof api.getCoverLetter>>>(["cover-letter", jobId], (current) => current && { ...current, letter: saved });
    }
  });
  const exportPdf = useMutation({
    mutationFn: async () => {
      if (dirty) await save.mutateAsync({ body, resumeId });
      return api.exportCoverLetterPdf(jobId);
    },
    onSuccess: (blob) => downloadBlob(blob, `cover-letter-${job.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "letter"}.pdf`)
  });
  const remove = useMutation({
    mutationFn: () => api.deleteCoverLetter(jobId),
    onSuccess: () => {
      keepDraft("cover-letter", jobId, undefined);
      void queryClient.invalidateQueries({ queryKey: ["jobs"] });
      queryClient.removeQueries({ queryKey: ["cover-letter", jobId] });
      navigate("/app/jobs");
    }
  });

  async function copyText() {
    setCopyFailed(false);
    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
      return;
    } catch {
      // Some browsers block clipboard access; fall back to selecting the text and the older copy command.
    }
    const textarea = document.getElementById("cover-letter-body") as HTMLTextAreaElement | null;
    textarea?.focus();
    textarea?.select();
    const copiedWithCommand = Boolean(textarea) && document.execCommand("copy");
    setCopied(copiedWithCommand);
    setCopyFailed(!copiedWithCommand);
  }

  function discardChanges() {
    edit({ body: savedBody, resumeId: savedResumeId });
    setRestored(false);
    setLastDraft(null);
    setConfirmDiscard(false);
  }

  const requestDraft = () => (body.trim() && body !== lastDraft?.body ? setConfirmReplace(true) : draft.mutate());
  const error = draft.error ?? save.error ?? exportPdf.error ?? remove.error;
  const busy = draft.isPending || save.isPending || exportPdf.isPending || remove.isPending;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Your letter</CardTitle>
          <CardDescription>Blank lines separate paragraphs. Only include what's true for you.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Stacked: the editor column can be narrow even on wide screens. */}
          <div className="flex flex-col gap-3">
            <div className="min-w-0 space-y-2">
              <Label htmlFor="cover-letter-resume">Based on</Label>
              <select id="cover-letter-resume" className={SELECT} value={resumeId} onChange={(event) => edit({ resumeId: event.target.value })}>
                <option value="">Choose a resume</option>
                {builderResumes.data?.length ? <optgroup label="Built in dawn">{builderResumes.data.map((resume) => <option key={resume.id} value={resume.id}>{resume.name}</option>)}</optgroup> : null}
                {uploads.data?.some((resume) => resume.sourceType === "IMPORTED") ? <optgroup label="Uploaded">{uploads.data.filter((resume) => resume.sourceType === "IMPORTED").map((resume) => <option key={resume.id} value={resume.id}>{resume.name}</option>)}</optgroup> : null}
              </select>
            </div>
            <Button type="button" variant="outline" className="self-start" disabled={!resumeId || busy} onClick={requestDraft}>
              {draft.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Drafting...</> : <><Sparkles className="h-4 w-4" /> Draft with dawn</>}
            </Button>
          </div>
          {lastDraft && <DraftSource draft={lastDraft} />}
          {restored && dirty && <p role="status" className="border-l-[3px] border-brand bg-secondary p-3">Your unsaved changes from last time are here. Save them to keep them in your account.</p>}
          <div className="space-y-2">
            <Label htmlFor="cover-letter-body">Letter</Label>
            <Textarea id="cover-letter-body" className="min-h-[28rem] leading-6" value={body} maxLength={MAX_LENGTH} placeholder="Draft with dawn, or start writing your letter here." onChange={(event) => { edit({ body: event.target.value }); setCopied(false); setCopyFailed(false); save.reset(); }} />
            <p className="text-sm text-muted-foreground" aria-live="polite">{body.length.toLocaleString()} / {MAX_LENGTH.toLocaleString()} characters{dirty ? " · Unsaved changes" : hasSaved ? " · Saved" : ""}</p>
          </div>
          {error && <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-danger">{errorMessage(error, "Something went wrong. Please try again.")}</p>}
          {copied && <p role="status" className="flex items-center gap-2 text-brand"><Check className="h-4 w-4" aria-hidden="true" />Copied. Paste it into an email or an application form.</p>}
          {copyFailed && <p role="alert" className="border-l-[3px] border-warning bg-warning-soft p-3 text-warning">Your browser blocked copying. The letter is selected; press Ctrl+C (or ⌘C on a Mac) to copy it.</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={!body.trim() || !dirty || busy} onClick={() => save.mutate({ body, resumeId })}>{save.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving...</> : <><Save className="h-4 w-4" /> Save</>}</Button>
            <Button type="button" variant="outline" disabled={!body.trim()} onClick={() => void copyText()}><Copy className="h-4 w-4" /> Copy text</Button>
            <Button type="button" variant="outline" disabled={!body.trim() || busy} onClick={() => exportPdf.mutate()}>{exportPdf.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Preparing PDF...</> : <><Download className="h-4 w-4" /> Download PDF</>}</Button>
            {dirty && <Button type="button" variant="ghost" disabled={busy} onClick={() => setConfirmDiscard(true)}>Discard changes</Button>}
            {hasSaved && <Button type="button" variant="ghost" className="ml-auto text-muted-foreground hover:bg-danger-soft hover:text-danger" disabled={busy} onClick={() => setConfirmDelete(true)}><Trash2 className="h-4 w-4" /> Delete</Button>}
          </div>
        </CardContent>
      </Card>

      <div className="min-w-0 space-y-2 lg:sticky lg:top-24 lg:self-start">
        <p className="font-semibold text-muted-foreground">Preview</p>
        <CoverLetterPaper
          className="shadow-xl shadow-slate-900/15"
          sender={sender.data ?? DEFAULT_SENDER}
          job={job}
          date={new Date()}
          body={body}
        />
      </div>

      <ConfirmDialog
        open={confirmReplace}
        title="Replace your letter with a new draft?"
        description="Your current text will be replaced. Save it first, or copy anything you want to keep."
        confirmLabel="Replace with draft"
        pendingLabel="Drafting..."
        confirmVariant="default"
        pending={draft.isPending}
        onCancel={() => setConfirmReplace(false)}
        onConfirm={() => { setConfirmReplace(false); draft.mutate(); }}
      />
      <ConfirmDialog
        open={confirmDiscard}
        fallbackFocusId="cover-letter-body"
        title="Discard your changes?"
        description={hasSaved ? "The letter goes back to the last version you saved." : "The text you wrote will be cleared. This letter hasn't been saved yet."}
        confirmLabel="Discard changes"
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={discardChanges}
      />
      <ConfirmDialog
        open={confirmDelete}
        title="Delete this cover letter?"
        description="The letter for this job will be permanently deleted. Your resume and application are not affected."
        confirmLabel="Delete letter"
        pending={remove.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => remove.mutate()}
      />
    </div>
  );
}

export function CoverLetterPage() {
  const { jobId = "" } = useParams();
  const letter = useQuery({ queryKey: ["cover-letter", jobId], queryFn: () => api.getCoverLetter(jobId), enabled: Boolean(jobId), refetchOnWindowFocus: false });
  const job = letter.data?.job;
  usePageTitle(job ? `Cover letter · ${job.title}` : "Cover letter");

  return (
    <div className="space-y-6">
      <BackLink to="/app/jobs">Back to applications</BackLink>
      <div className="max-w-[60ch]">
        <h1 className={PAGE_TITLE}>{job ? `${job.title}${job.company ? ` at ${job.company}` : ""}` : "Cover letter"}</h1>
        <p className="mt-2 text-lg text-muted-foreground">Draft a short letter from your resume, edit it, then copy the text or download a PDF that matches your resume.</p>
      </div>
      {letter.isLoading ? (
        <p className="text-muted-foreground">Loading...</p>
      ) : letter.isError || !letter.data ? (
        <Card className="border-danger-border bg-danger-soft"><CardContent className="py-10 text-center"><p className="font-semibold text-danger">This cover letter couldn't be loaded</p><p className="mt-1 text-danger/80">{errorMessage(letter.error, "Please try again.")}</p><Link to="/app/jobs" className={buttonVariants({ variant: "outline", className: "mt-4" })}>Back to applications</Link></CardContent></Card>
      ) : (
        <CoverLetterEditor jobId={jobId} job={letter.data.job} letter={letter.data.letter} suggestedResumeId={letter.data.suggestedResumeId} />
      )}
    </div>
  );
}
