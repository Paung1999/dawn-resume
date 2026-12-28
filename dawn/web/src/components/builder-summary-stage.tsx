import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { BuilderContent, BuilderLayout } from "@/lib/types";
import type { BuilderHints } from "@/lib/example-resumes";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Field, StageIntro, StageNote, TextButton, type UpdateContent } from "@/components/builder-stage-layout";

export function SummaryStage({ resumeId, content, updateContent, language, hints }: { hints?: BuilderHints; resumeId: string; content: BuilderContent; updateContent: UpdateContent; language: BuilderLayout["spellcheckLanguage"] }) {
  const suggest = useMutation({ mutationFn: () => api.getBuilderSummarySuggestions(resumeId, { targetRole: content.contact.headline || undefined }) });
  /** What was in the box before a draft replaced it. */
  const [replaced, setReplaced] = useState<string | null>(null);
  const setSummary = (summary: string) => updateContent((current) => ({ ...current, summary }));
  const drafts = suggest.data?.drafts ?? [];
  const applyDraft = (text: string) => {
    setReplaced(content.summary);
    setSummary(text);
    suggest.reset();
    document.getElementById("builder-summary")?.focus();
  };

  return (
    <StageIntro title="Summary" description="Two to four sentences: your role, what you do best and the work you want next.">
      <div className="border-y border-b-border border-t-foreground pb-3 pt-[1.375rem]">
        <Field id="builder-summary" label="Your summary" hint={`${content.summary.trim().length} characters`}><Textarea id="builder-summary" className="min-h-44 [field-sizing:content]" value={content.summary} placeholder={hints?.summary} onChange={(event) => { setSummary(event.target.value); setReplaced(null); }} spellCheck lang={language} /></Field>
        <div className="mt-1.5 flex flex-wrap gap-x-7">
          <TextButton disabled={suggest.isPending} onClick={() => suggest.mutate()}>{suggest.isPending ? "Thinking..." : "Suggest a summary"}</TextButton>
          {replaced !== null && <TextButton onClick={() => { setSummary(replaced); setReplaced(null); document.getElementById("builder-summary")?.focus(); }}>Undo</TextButton>}
        </div>
      </div>
      {suggest.isError && <StageNote role="alert">Suggestions aren't available right now. You can write your own summary.</StageNote>}
      {suggest.data && drafts.length === 0 && <StageNote>There isn't enough on your resume yet to draft a summary. Add experience or skills first.</StageNote>}
      {drafts.length > 0 && (
        <section aria-labelledby="summary-drafts-heading" className="mt-6 bg-secondary p-5">
          <h2 id="summary-drafts-heading" className="text-[1.375rem] font-semibold leading-tight">Drafts from your resume</h2>
          <p className="mt-1 text-muted-foreground" role="status">{suggest.data?.notice ?? "Check that every detail is true before you use one."}{content.summary.trim() && " It replaces the text above."}</p>
          <ul className="mt-3.5 border-t border-foreground">
            {drafts.map((draft) => (
              <li key={draft.id} className="border-b border-panel-line py-4">
                <h3 className="font-semibold">{draft.title}</h3>
                <p className="mt-1">{draft.text}</p>
                <p className="mt-1.5 text-muted-foreground">{draft.rationale}</p>
                <Button type="button" variant="outline" className="mt-3 text-base" aria-label={`Use this draft: ${draft.title}`} onClick={() => applyDraft(draft.text)}>Use this draft</Button>
              </li>
            ))}
          </ul>
          <TextButton className="mt-2" onClick={() => { suggest.reset(); document.getElementById("builder-summary")?.focus(); }}>No thanks</TextButton>
        </section>
      )}
    </StageIntro>
  );
}
