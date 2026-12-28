import type { BuilderContent, BuilderEducationEntry, BuilderLayout } from "@/lib/types";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { makeId, educationEntryError, entryHasContent, moveItem } from "@/components/builder-stage-rules";
import { AddEntryButton, CheckField, Field, StageEntry, StageIntro, useEntryEditing, type FocusRequest, type UpdateContent } from "@/components/builder-stage-layout";

const ADD_ID = "builder-add-education";

export function EducationStage({ content, updateContent, language, focusRequest }: { content: BuilderContent; updateContent: UpdateContent; language: BuilderLayout["spellcheckLanguage"]; focusRequest: FocusRequest }) {
  const editing = useEntryEditing(content.education[0]?.id, focusRequest);
  const change = (next: (entries: BuilderEducationEntry[]) => BuilderEducationEntry[]) => updateContent((current) => ({ ...current, education: next(current.education) }));
  const update = (id: string, patch: Partial<BuilderEducationEntry>) => change((entries) => entries.map((entry) => entry.id === id ? { ...entry, ...patch } : entry));
  const add = () => { const id = makeId("education"); change((entries) => [...entries, { id }]); editing.open(id); };

  return (
    <StageIntro title="Education" description="Degrees, courses or training that support the work you want next. Newest first.">
      <div className="border-t border-foreground">
        {content.education.map((entry, index) => (
          <StageEntry key={entry.id} entry={entry} kind="education" title={entry.degree || entry.institution} detail={entry.degree ? entry.institution : undefined} error={educationEntryError(entry)} index={index} total={content.education.length} editing={editing} addButtonId={ADD_ID} hasContent={entryHasContent(entry)} onMove={(direction) => change((entries) => moveItem(entries, index, direction))} onDelete={() => change((entries) => entries.filter((item) => item.id !== entry.id))}>
            <Field id={`${entry.id}-degree`} label="Degree or qualification"><Input id={`${entry.id}-degree`} value={entry.degree ?? ""} onChange={(event) => update(entry.id, { degree: event.target.value })} placeholder="Bachelor of Science" /></Field>
            <Field id={`${entry.id}-institution`} label="School or university"><Input id={`${entry.id}-institution`} value={entry.institution ?? ""} onChange={(event) => update(entry.id, { institution: event.target.value })} /></Field>
            <Field id={`${entry.id}-field`} label="Field of study"><Input id={`${entry.id}-field`} value={entry.fieldOfStudy ?? ""} onChange={(event) => update(entry.id, { fieldOfStudy: event.target.value })} placeholder="Computer science" /></Field>
            <Field id={`${entry.id}-location`} label="Location"><Input id={`${entry.id}-location`} value={entry.location ?? ""} onChange={(event) => update(entry.id, { location: event.target.value })} placeholder="City, country" /></Field>
            <Field id={`${entry.id}-start`} label="Started"><Input id={`${entry.id}-start`} value={entry.startDate ?? ""} onChange={(event) => update(entry.id, { startDate: event.target.value })} placeholder="2019" /></Field>
            {!entry.inProgress && <Field id={`${entry.id}-end`} label="Finished"><Input id={`${entry.id}-end`} value={entry.endDate ?? ""} onChange={(event) => update(entry.id, { endDate: event.target.value })} placeholder="2023" /></Field>}
            <CheckField checked={entry.inProgress ?? false} onChange={(event) => update(entry.id, { inProgress: event.target.checked })}>I'm still studying here</CheckField>
            <Field id={`${entry.id}-details`} label="Coursework, honors or a short description" hint="Optional" wide><Textarea id={`${entry.id}-details`} value={entry.details ?? ""} onChange={(event) => update(entry.id, { details: event.target.value })} spellCheck lang={language} /></Field>
          </StageEntry>
        ))}
      </div>
      <AddEntryButton id={ADD_ID} onClick={add}>{content.education.length ? "Add more education" : "Add education"}</AddEntryButton>
    </StageIntro>
  );
}
