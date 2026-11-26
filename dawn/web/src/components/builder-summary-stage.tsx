import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Check, ChevronDown, ChevronUp, Sparkles, X } from "lucide-react";
import { api } from "@/lib/api";
import type { BuilderContent, BuilderLayout } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { StageIntro } from "@/components/builder-stage-layout";

export function SummaryStage({ resumeId, content, updateContent, errors, language }: { resumeId: string; content: BuilderContent; updateContent: (updater: (current: BuilderContent) => BuilderContent) => void; errors: string[]; language: BuilderLayout["spellcheckLanguage"] }) {
  const suggestions = useMutation({ mutationFn: () => api.getBuilderSummarySuggestions(resumeId, { targetRole: content.contact.headline || undefined }) });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!suggestions.data) return;
    const first = suggestions.data.drafts[0]?.id ?? null;
    setSelectedId(first);
    setExpandedId(first);
    setDialogOpen(true);
  }, [suggestions.data]);

  useEffect(() => {
    if (!dialogOpen) return;
    const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setDialogOpen(false); };
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>("button, input, textarea, select, [href], [tabindex]:not([tabindex='-1'])")).filter((element) => !element.hasAttribute("disabled"));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    window.addEventListener("keydown", trapFocus);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("keydown", trapFocus);
      returnFocus?.focus();
    };
  }, [dialogOpen]);

  const selected = suggestions.data?.drafts.find((draft) => draft.id === selectedId);
  const assistanceNotice = suggestions.data?.source === "deterministic-fallback"
    ? suggestions.data.notice
    : suggestions.data?.source === "deterministic"
      ? "These local drafts are deterministic examples based on your saved content. Review every detail before using one."
      : "These drafts are AI-generated. Review every detail before using one.";
  return <StageIntro eyebrow="Step 6 of 7" title="Tell us about your background" description="Write a concise introduction that connects your strengths to the work you want to do next." tip="Aim for two to four sentences. Specific evidence is more useful than a list of general adjectives." errors={errors}><div className="space-y-5"><Card><CardHeader><CardTitle className="text-base">Your professional summary</CardTitle><CardDescription>This is saved as your resume content. AI drafts remain separate until you explicitly use one.</CardDescription></CardHeader><CardContent><Textarea id="builder-summary" className="min-h-44" value={content.summary} onChange={(event) => updateContent((current) => ({ ...current, summary: event.target.value }))} placeholder="Write a short introduction about your role, strengths, and the value you bring..." spellCheck lang={language} /><div className="mt-3 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-muted-foreground">{content.summary.trim().length} characters</p><Button type="button" variant="outline" disabled={suggestions.isPending} onClick={() => suggestions.mutate()}><Sparkles className="h-4 w-4" />{suggestions.isPending ? "Drafting..." : "Suggest summaries"}</Button></div></CardContent></Card>{suggestions.error && <div className="rounded-xl border border-danger-border bg-danger-soft p-4 text-sm text-danger" role="alert">Summary suggestions are unavailable right now. You can write and save your own summary.</div>}{dialogOpen && suggestions.data && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="presentation"><div ref={dialogRef} tabIndex={-1} className="max-h-[min(760px,90vh)] w-full max-w-2xl overflow-y-auto rounded-2xl bg-card p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="summary-dialog-title"><div className="flex items-start justify-between gap-4"><div><p className="eyebrow">AI assistance</p><h2 id="summary-dialog-title" className="mt-2 text-xl font-semibold">Drafts based on your saved experience</h2><p className="mt-2 text-sm text-muted-foreground">{assistanceNotice}</p></div><Button type="button" size="icon" variant="ghost" aria-label="Close summary suggestions" onClick={() => setDialogOpen(false)}><X className="h-5 w-5" /></Button></div><div className="mt-6 space-y-3">{suggestions.data.drafts.length === 0 ? <p className="rounded-xl bg-warning-soft p-4 text-sm text-warning">No grounded summary draft could be built from the saved details. Add supporting experience or skills, or write your own summary here.</p> : suggestions.data.drafts.map((draft) => { const expanded = expandedId === draft.id; const selectedDraft = selectedId === draft.id; return <div key={draft.id} className={cn("rounded-xl border p-4", selectedDraft ? "border-ring bg-accent/60 ring-2 ring-accent" : "border-border bg-card")}><div className="flex items-start gap-3"><button type="button" aria-label={`Select ${draft.title}`} aria-pressed={selectedDraft} onClick={() => setSelectedId(draft.id)} className={cn("mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border", selectedDraft ? "border-ring bg-brand" : "border-muted-foreground")}>{selectedDraft && <Check className="h-3 w-3 text-brand-foreground" />}</button><button type="button" className="min-w-0 flex-1 text-left" onClick={() => { setSelectedId(draft.id); setExpandedId(expanded ? null : draft.id); }}><p className="font-medium">{draft.title}</p><p className={cn("mt-2 text-sm leading-6 text-subtle", !expanded && "line-clamp-2")}>{draft.text}</p>{expanded && <p className="mt-3 text-xs leading-5 text-muted-foreground">Why this draft: {draft.rationale}</p>}</button><Button type="button" size="icon" variant="ghost" aria-label={`${expanded ? "Collapse" : "Expand"} ${draft.title}`} onClick={() => setExpandedId(expanded ? null : draft.id)}>{expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</Button></div></div>; })}</div><div className="mt-6 flex flex-wrap items-center justify-between gap-3"><Button type="button" variant="ghost" onClick={() => setDialogOpen(false)}>I’ll add my own</Button><Button type="button" disabled={!selected} onClick={() => { if (selected) updateContent((current) => ({ ...current, summary: selected.text })); setDialogOpen(false); }}>Use this version</Button></div></div></div>}</div></StageIntro>;
}
