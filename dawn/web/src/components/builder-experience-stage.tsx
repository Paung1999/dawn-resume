import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { BuilderContent, BuilderExperienceEntry, BuilderLayout } from "@/lib/types";
import type { BuilderHints } from "@/lib/example-resumes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { makeId, bulletNeedsDetails, entryHasContent, experienceEntryError, experienceSuggestionRequest, moveItem } from "@/components/builder-stage-rules";
import { AddEntryButton, BulletEditor, CheckField, Field, StageEntry, StageIntro, StageNote, TextButton, useEntryEditing, type FocusRequest, type UpdateContent } from "@/components/builder-stage-layout";

const ADD_ID = "builder-add-experience";

/** Puts a line in the first empty place, or at the end. Other empty lines stay, with their hints. */
function withLine(bullets: string[], line: string) {
  const empty = bullets.findIndex((bullet) => !bullet.trim());
  return empty < 0 ? [...bullets, line] : bullets.map((bullet, index) => index === empty ? line : bullet);
}

/** The lines of one job, with AI suggestions offered one at a time. */
function JobLines({ resumeId, entry, language, hints, onChange }: { resumeId: string; hints?: string[]; entry: BuilderExperienceEntry; language: string; onChange: (bullets: string[]) => void }) {
  const [position, setPosition] = useState(0);
  const suggest = useMutation({
    mutationFn: () => api.getBuilderExperienceSuggestions(resumeId, experienceSuggestionRequest(entry)),
    onMutate: () => setPosition(0)
  });
  const bullets = entry.bullets ?? [];
  const suggestions = suggest.data?.suggestions ?? [];
  const offer = suggestions[position];
  const suggestId = `${entry.id}-suggest`;
  const next = () => {
    // The panel closes after the last one, so focus goes back to the button that opened it.
    if (position === suggestions.length - 1) document.getElementById(suggestId)?.focus();
    setPosition(position + 1);
  };

  return (
    <div className="col-span-full">
      <BulletEditor entryId={entry.id} bullets={bullets} onChange={onChange} language={language} placeholder="Reduced load time by…" hints={hints}>
        <TextButton id={suggestId} aria-disabled={suggest.isPending} onClick={() => { if (!suggest.isPending) suggest.mutate(); }}>{suggest.isPending ? "Thinking..." : "Suggest a line"}</TextButton>
      </BulletEditor>
      {suggest.isError && <StageNote role="alert">Suggestions aren't available right now. You can keep writing your own lines.</StageNote>}
      {suggest.data && suggestions.length === 0 && <StageNote>{entry.title?.trim() ? "No suggestions came back for this job. Try again, or write a line about something you did here." : "Add a job title first, so the suggestions can fit it."}</StageNote>}
      {offer && (
        <div className="mt-2.5 bg-secondary px-[1.125rem] py-4" role="group" aria-label="Suggested line">
          <div aria-live="polite">
            <p className="text-[1.0625rem]">{offer.text}</p>
            <p className="mt-1.5 text-muted-foreground">{offer.rationale} Add it only if it's true for you.</p>
            {bulletNeedsDetails(offer.text) && <p className="mt-1.5 text-warning">It has a placeholder to replace with your own details.</p>}
            {suggest.data?.notice && <p className="mt-1.5 text-muted-foreground">{suggest.data.notice}</p>}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
            <Button type="button" variant="outline" className="text-base" onClick={() => { onChange(withLine(bullets, offer.text)); next(); }}>Yes, add it</Button>
            <TextButton onClick={next}>No thanks</TextButton>
            <span className="ml-auto text-muted-foreground">{position + 1} of {suggestions.length}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function ExperienceStage({ resumeId, content, updateContent, language, focusRequest, hints }: { hints?: BuilderHints; resumeId: string; content: BuilderContent; updateContent: UpdateContent; language: BuilderLayout["spellcheckLanguage"]; focusRequest: FocusRequest }) {
  const editing = useEntryEditing(content.experience[0]?.id, focusRequest);
  const change = (next: (entries: BuilderExperienceEntry[]) => BuilderExperienceEntry[]) => updateContent((current) => ({ ...current, experience: next(current.experience) }));
  const update = (id: string, patch: Partial<BuilderExperienceEntry>) => change((entries) => entries.map((entry) => entry.id === id ? { ...entry, ...patch } : entry));
  const add = () => { const id = makeId("experience"); change((entries) => [...entries, { id, bullets: [] }]); editing.open(id); };

  return (
    <StageIntro title="Experience" description="Newest first. Lead each line with what you did, then what changed.">
      <div className="border-t border-foreground">
        {content.experience.map((entry, index) => (
          <StageEntry key={entry.id} entry={entry} kind="job" title={entry.title || entry.employer} detail={entry.title ? entry.employer : undefined} error={experienceEntryError(entry)} index={index} total={content.experience.length} editing={editing} addButtonId={ADD_ID} hasContent={entryHasContent(entry)} onMove={(direction) => change((entries) => moveItem(entries, index, direction))} onDelete={() => change((entries) => entries.filter((item) => item.id !== entry.id))}>
            <Field id={`${entry.id}-title`} label="Job title"><Input id={`${entry.id}-title`} value={entry.title ?? ""} onChange={(event) => update(entry.id, { title: event.target.value })} placeholder={hints?.titles[entry.id]} /></Field>
            <Field id={`${entry.id}-employer`} label="Employer"><Input id={`${entry.id}-employer`} value={entry.employer ?? ""} onChange={(event) => update(entry.id, { employer: event.target.value })} /></Field>
            <Field id={`${entry.id}-start`} label="Started"><Input id={`${entry.id}-start`} value={entry.startDate ?? ""} onChange={(event) => update(entry.id, { startDate: event.target.value })} placeholder="Jan 2022" /></Field>
            {!entry.current && <Field id={`${entry.id}-end`} label="Ended"><Input id={`${entry.id}-end`} value={entry.endDate ?? ""} onChange={(event) => update(entry.id, { endDate: event.target.value })} placeholder="May 2024" /></Field>}
            <Field id={`${entry.id}-location`} label="Location"><Input id={`${entry.id}-location`} value={entry.location ?? ""} onChange={(event) => update(entry.id, { location: event.target.value })} placeholder="City or remote" /></Field>
            <Field id={`${entry.id}-type`} label="Employment type"><Input id={`${entry.id}-type`} value={entry.employmentType ?? ""} onChange={(event) => update(entry.id, { employmentType: event.target.value })} placeholder="Full-time" /></Field>
            <CheckField checked={entry.current ?? false} onChange={(event) => update(entry.id, { current: event.target.checked })}>I work here now</CheckField>
            <JobLines resumeId={resumeId} entry={entry} language={language} hints={hints?.jobs[entry.id]} onChange={(bullets) => update(entry.id, { bullets })} />
          </StageEntry>
        ))}
      </div>
      <AddEntryButton id={ADD_ID} onClick={add}>{content.experience.length ? "Add another job" : "Add a job"}</AddEntryButton>
    </StageIntro>
  );
}
