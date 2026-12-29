import { useState } from "react";
import { Plus, X } from "lucide-react";
import type { BuilderContent, BuilderCustomEntry, BuilderCustomSection, BuilderLanguageEntry, BuilderLayout } from "@/lib/types";
import { findSectionPreset, sectionPresets } from "@/lib/section-presets";
import { entryHasContent, makeId, moveItem } from "@/components/builder-stage-rules";
import { AddEntryButton, Field, SELECT, StageEntry, StageSection, TextButton, type EntryEditing, type UpdateContent } from "@/components/builder-stage-layout";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const PROFICIENCIES: BuilderLanguageEntry["proficiency"][] = ["native", "fluent", "professional", "conversational", "basic"];
const capitalize = (value: string) => value[0]!.toUpperCase() + value.slice(1);
// Keep in sync with maxCustomSections in api/src/modules/resumeBuilder/schema.ts.
const MAX_CUSTOM_SECTIONS = 6;
const ADD_SECTION_ID = "builder-add-custom-section";

export function BuilderLanguagesCustomSections({ content, updateContent, layout, setLayout, editing }: { content: BuilderContent; updateContent: UpdateContent; layout: BuilderLayout; setLayout: (layout: BuilderLayout) => void; editing: EntryEditing }) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const changeLanguages = (next: (entries: BuilderLanguageEntry[]) => BuilderLanguageEntry[]) => updateContent((current) => ({ ...current, languages: next(current.languages) }));
  const updateLanguage = (id: string, patch: Partial<BuilderLanguageEntry>) => changeLanguages((entries) => entries.map((entry) => entry.id === id ? { ...entry, ...patch } : entry));
  const updateSection = (id: string, patch: (section: BuilderCustomSection) => Partial<BuilderCustomSection>) => updateContent((current) => ({ ...current, customSections: current.customSections.map((section) => section.id === id ? { ...section, ...patch(section) } : section) }));
  const changeEntries = (id: string, next: (entries: BuilderCustomEntry[]) => BuilderCustomEntry[]) => updateSection(id, (section) => ({ entries: next(section.entries) }));

  const unusedPresets = sectionPresets.filter((preset) => !content.customSections.some((section) => findSectionPreset(section.title) === preset));

  /** A ready-made section opens on its first entry. The user's own opens on its title. */
  const addSection = (presetTitle?: string) => {
    const entries: BuilderCustomEntry[] = presetTitle ? [{ id: makeId("custom-entry"), title: "", bullets: [] }] : [];
    const section: BuilderCustomSection = { id: makeId("custom"), title: presetTitle ?? "New section", entries };
    updateContent((current) => ({ ...current, customSections: [...current.customSections, section] }));
    setLayout({ ...layout, sectionOrder: [...layout.sectionOrder.filter((key) => key !== "customSections"), `custom:${section.id}`] });
    editing.open(entries[0]?.id ?? section.id);
  };
  const deleteSection = (id: string) => {
    updateContent((current) => ({ ...current, customSections: current.customSections.filter((section) => section.id !== id) }));
    setLayout({ ...layout, sectionOrder: layout.sectionOrder.filter((key) => key !== `custom:${id}`) });
    setDeletingId(null);
    editing.removed(ADD_SECTION_ID);
  };

  return (
    <>
      <StageSection title="Languages" description="They go on one line of your resume.">
        {content.languages.map((entry, index) => (
          <div key={entry.id} data-entry={entry.id} className="grid gap-4 border-b border-border py-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_8.5rem]">
            <Field id={`${entry.id}-language`} label="Language"><Input id={`${entry.id}-language`} value={entry.language} onChange={(event) => updateLanguage(entry.id, { language: event.target.value })} /></Field>
            <Field id={`${entry.id}-proficiency`} label="Level"><select id={`${entry.id}-proficiency`} className={SELECT} value={entry.proficiency} onChange={(event) => updateLanguage(entry.id, { proficiency: event.target.value as BuilderLanguageEntry["proficiency"] })}>{PROFICIENCIES.map((level) => <option key={level} value={level}>{capitalize(level)}</option>)}</select></Field>
            <div className="flex items-center justify-end gap-4 sm:mt-[1.6875rem] sm:self-start">
              {index > 0 && <TextButton aria-label={`Move ${entry.language || "language"} up`} onClick={() => changeLanguages((entries) => moveItem(entries, index, -1))}>Move up</TextButton>}
              <Button type="button" size="icon" variant="ghost" className="h-11 w-11 text-muted-foreground" aria-label={`Remove ${entry.language || "language"}`} onClick={() => { changeLanguages((entries) => entries.filter((item) => item.id !== entry.id)); editing.removed("builder-add-language"); }}><X className="h-5 w-5" /></Button>
            </div>
          </div>
        ))}
        <AddEntryButton id="builder-add-language" onClick={() => { const id = makeId("language"); changeLanguages((entries) => [...entries, { id, language: "", proficiency: "basic" }]); editing.open(id); }}>{content.languages.length ? "Add another language" : "Add a language"}</AddEntryButton>
      </StageSection>

      {content.customSections.map((section) => {
        const addId = `${section.id}-add-entry`;
        const preset = findSectionPreset(section.title);
        return (
          <StageSection key={section.id} title={section.title.trim() || "Untitled section"} description={preset?.description}>
            <div data-entry={section.id} className="flex flex-wrap items-end gap-x-6 gap-y-2 border-b border-border py-5">
              <div className="min-w-0 flex-1 basis-56"><Field id={`${section.id}-title`} label="Section title"><Input id={`${section.id}-title`} maxLength={40} value={section.title} onChange={(event) => updateSection(section.id, () => ({ title: event.target.value }))} /></Field></div>
              <TextButton aria-label={`Delete ${section.title.trim() || "section"}`} className="text-danger" onClick={() => section.entries.some(entryHasContent) ? setDeletingId(section.id) : deleteSection(section.id)}>Delete section</TextButton>
            </div>
            {section.entries.map((entry, index) => {
              const update = (patch: Partial<BuilderCustomEntry>) => changeEntries(section.id, (entries) => entries.map((item) => item.id === entry.id ? { ...item, ...patch } : item));
              return (
                <StageEntry key={entry.id} entry={entry} kind="entry" title={entry.title} detail={entry.subtitle} index={index} total={section.entries.length} editing={editing} addButtonId={addId} hasContent={entryHasContent(entry)} onMove={(direction) => changeEntries(section.id, (entries) => moveItem(entries, index, direction))} onDelete={() => changeEntries(section.id, (entries) => entries.filter((item) => item.id !== entry.id))}>
                  <Field id={`${entry.id}-title`} label="Title"><Input id={`${entry.id}-title`} placeholder={preset?.entryTitle} value={entry.title} onChange={(event) => update({ title: event.target.value })} /></Field>
                  <Field id={`${entry.id}-subtitle`} label="Second line"><Input id={`${entry.id}-subtitle`} placeholder={preset?.entrySubtitle} value={entry.subtitle ?? ""} onChange={(event) => update({ subtitle: event.target.value })} /></Field>
                  <Field id={`${entry.id}-start`} label="Started"><Input id={`${entry.id}-start`} value={entry.startDate ?? ""} onChange={(event) => update({ startDate: event.target.value })} /></Field>
                  <Field id={`${entry.id}-end`} label="Ended"><Input id={`${entry.id}-end`} value={entry.endDate ?? ""} onChange={(event) => update({ endDate: event.target.value })} /></Field>
                  <Field id={`${entry.id}-bullets`} label="Details" hint="One per line." wide><Textarea id={`${entry.id}-bullets`} className="min-h-24" value={entry.bullets.join("\n")} onChange={(event) => update({ bullets: event.target.value.split("\n") })} /></Field>
                </StageEntry>
              );
            })}
            <AddEntryButton id={addId} onClick={() => { const id = makeId("custom-entry"); changeEntries(section.id, (entries) => [...entries, { id, title: "", bullets: [] }]); editing.open(id); }}>{section.entries.length ? "Add another entry" : "Add an entry"}</AddEntryButton>
          </StageSection>
        );
      })}

      {content.customSections.length < MAX_CUSTOM_SECTIONS && (
        <StageSection title="Add another section" description={`Choose one, or make your own. You can add up to ${MAX_CUSTOM_SECTIONS}.`}>
          {unusedPresets.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2.5">
              {unusedPresets.map(({ title }) => <Button key={title} type="button" variant="outline" aria-label={`Add ${title}`} onClick={() => addSection(title)}><Plus className="h-4 w-4" aria-hidden="true" />{title}</Button>)}
            </div>
          )}
          <AddEntryButton id={ADD_SECTION_ID} onClick={() => addSection()}>Add your own section</AddEntryButton>
        </StageSection>
      )}
      <ConfirmDialog open={deletingId !== null} title="Delete this section?" description="This removes the section and everything in it from your resume." onCancel={() => setDeletingId(null)} onConfirm={() => deletingId && deleteSection(deletingId)} />
    </>
  );
}
