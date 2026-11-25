import { useEffect, useState } from "react";
import { scrollBehavior } from "@/lib/motion";
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import type { BuilderContent, BuilderCustomEntry, BuilderCustomSection, BuilderLanguageEntry, BuilderLayout, BuilderResumeIssue } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const proficiencies: BuilderLanguageEntry["proficiency"][] = ["native", "fluent", "professional", "conversational", "basic"];
const pretty = (value: string) => value[0]!.toUpperCase() + value.slice(1);
const makeId = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
const move = <T,>(values: T[], index: number, direction: -1 | 1) => {
  const target = index + direction;
  if (target < 0 || target >= values.length) return values;
  const next = [...values]; [next[index], next[target]] = [next[target]!, next[index]!]; return next;
};
const populated = (value: string | undefined) => Boolean(value?.trim());
const hasContent = (entry: object) => Object.entries(entry).some(([key, value]) => key !== "id" && (typeof value === "string" ? populated(value) : Array.isArray(value) ? value.some((item) => typeof item === "string" && populated(item)) : false));

export function BuilderLanguagesCustomSections({
  content, updateContent, layout, setLayout, focusRequest
}: {
  content: BuilderContent;
  updateContent: (updater: (current: BuilderContent) => BuilderContent) => void;
  layout: BuilderLayout;
  setLayout: (layout: BuilderLayout) => void;
  focusRequest: { issue: BuilderResumeIssue; token: number } | null;
}) {
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [openCustomId, setOpenCustomId] = useState<string | null>(null);
  const [pendingDeleteCustom, setPendingDeleteCustom] = useState<string | null>(null);

  useEffect(() => {
    const issue = focusRequest?.issue;
    if (issue?.location.step !== "additional" || !issue.location.entryId) return;
    const id = issue.location.entryId;
    const owner = content.customSections.find((section) => section.id === id || section.entries.some((entry) => entry.id === id));
    if (owner) {
      setOpenCustomId(owner.id);
      if (owner.id !== id) setEditingEntryId(id);
    }
  }, [content.customSections, content.languages, focusRequest]);

  useEffect(() => {
    if (focusRequest?.issue.location.step !== "additional") return;
    const field = focusRequest.issue.location.field;
    const id = focusRequest.issue.location.entryId;
    const bullet = /^bullets\[(\d+)\]$/.exec(field);
    const targetId = id ? `${id}-${field === "language" ? "language" : bullet ? "bullets" : field}` : "builder-add-language";
    let secondFrame = 0;
    const frame = requestAnimationFrame(() => { secondFrame = requestAnimationFrame(() => {
      const target = document.getElementById(targetId) ?? document.querySelector<HTMLElement>("#builder-extra-sections button");
      target?.focus(); target?.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
    }); });
    return () => { cancelAnimationFrame(frame); cancelAnimationFrame(secondFrame); };
  }, [focusRequest, editingEntryId, openCustomId]);

  const updateLanguage = (id: string, patch: Partial<BuilderLanguageEntry>) => updateContent((current) => ({ ...current, languages: current.languages.map((entry) => entry.id === id ? { ...entry, ...patch } : entry) }));
  const addLanguage = () => {
    const entry: BuilderLanguageEntry = { id: makeId("language"), language: "", proficiency: "basic" };
    updateContent((current) => ({ ...current, languages: [...current.languages, entry] }));
  };
  const addCustomSection = () => {
    if (content.customSections.length >= 3) return;
    const section: BuilderCustomSection = { id: makeId("custom"), title: "New section", entries: [] };
    updateContent((current) => ({ ...current, customSections: [...current.customSections, section] }));
    setLayout({ ...layout, sectionOrder: [...layout.sectionOrder.filter((key) => key !== "customSections"), `custom:${section.id}`] });
    setOpenCustomId(section.id);
  };
  const updateSection = (id: string, patch: Partial<BuilderCustomSection>) => updateContent((current) => ({ ...current, customSections: current.customSections.map((section) => section.id === id ? { ...section, ...patch } : section) }));
  const deleteCustomSection = (id: string) => {
    updateContent((current) => ({ ...current, customSections: current.customSections.filter((section) => section.id !== id) }));
    setLayout({ ...layout, sectionOrder: layout.sectionOrder.filter((key) => key !== `custom:${id}`) });
    setPendingDeleteCustom(null); setOpenCustomId(null); setEditingEntryId(null);
  };
  const addCustomEntry = (section: BuilderCustomSection) => {
    const entry: BuilderCustomEntry = { id: makeId("custom-entry"), title: "", bullets: [] };
    updateSection(section.id, { entries: [...section.entries, entry] }); setEditingEntryId(entry.id);
  };
  const updateCustomEntry = (section: BuilderCustomSection, id: string, patch: Partial<BuilderCustomEntry>) => updateSection(section.id, { entries: section.entries.map((entry) => entry.id === id ? { ...entry, ...patch } : entry) });

  return <div id="builder-extra-sections" className="mt-8 space-y-5">
    <Card>
      <CardHeader><CardTitle className="text-base">Languages</CardTitle><CardDescription>Add languages and your proficiency. They render together on one line.</CardDescription></CardHeader>
      <CardContent className="space-y-3">
        {content.languages.map((entry, index) => <div key={entry.id} className="grid items-end gap-3 rounded-xl border border-border bg-surface-muted/60 p-3 sm:grid-cols-[minmax(0,1fr)_minmax(180px,0.8fr)_auto]">
          <div className="space-y-2"><Label htmlFor={`${entry.id}-language`}>Language</Label><Input id={`${entry.id}-language`} value={entry.language} placeholder="English" onChange={(event) => updateLanguage(entry.id, { language: event.target.value })} /></div>
          <div className="space-y-2"><Label htmlFor={`${entry.id}-proficiency`}>Proficiency</Label><select id={`${entry.id}-proficiency`} value={entry.proficiency} onChange={(event) => updateLanguage(entry.id, { proficiency: event.target.value as BuilderLanguageEntry["proficiency"] })} className="flex h-10 w-full rounded-xl border border-input bg-field px-3 text-sm">{proficiencies.map((level) => <option key={level} value={level}>{pretty(level)}</option>)}</select></div>
          <div className="flex justify-end gap-1"><Button type="button" size="icon" variant="ghost" aria-label="Move language up" onClick={() => updateContent((current) => ({ ...current, languages: move(current.languages, index, -1) }))} disabled={index === 0}><ArrowUp className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" aria-label="Move language down" onClick={() => updateContent((current) => ({ ...current, languages: move(current.languages, index, 1) }))} disabled={index === content.languages.length - 1}><ArrowDown className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" aria-label="Delete language" onClick={() => updateContent((current) => ({ ...current, languages: current.languages.filter((item) => item.id !== entry.id) }))}><Trash2 className="h-4 w-4 text-danger" /></Button></div>
        </div>)}
        <Button id="builder-add-language" type="button" variant="outline" onClick={addLanguage}><Plus className="h-4 w-4" /> Add language</Button>
      </CardContent>
    </Card>

    <Card>
      <CardHeader><CardTitle className="text-base">Custom sections</CardTitle><CardDescription>Create up to three named sections with entries, dates, and bullets.</CardDescription></CardHeader>
      <CardContent className="space-y-4">
        {content.customSections.map((section, sectionIndex) => <Card key={section.id} className="border-border">
          <CardHeader className="flex-row items-start justify-between gap-3 pb-4"><div className="min-w-0 flex-1"><Badge className="border-border bg-surface-muted text-muted-foreground">Custom section {sectionIndex + 1}</Badge><CardTitle className="mt-2 truncate text-base">{section.title || "Untitled section"}</CardTitle><div className="mt-3 max-w-sm"><Label htmlFor={`${section.id}-title`}>Section title (40 characters max)</Label><Input id={`${section.id}-title`} maxLength={40} value={section.title} placeholder="Publications" onChange={(event) => updateSection(section.id, { title: event.target.value })} /></div></div><div className="flex gap-1"><Button type="button" size="sm" variant="outline" aria-expanded={openCustomId === section.id} onClick={() => setOpenCustomId(openCustomId === section.id ? null : section.id)}>{openCustomId === section.id ? <><ChevronUp className="h-4 w-4" /> Hide</> : <><ChevronDown className="h-4 w-4" /> Edit entries</>}</Button><Button type="button" size="icon" variant="ghost" aria-label="Remove custom section" onClick={() => section.entries.some(hasContent) || populated(section.title) ? setPendingDeleteCustom(section.id) : deleteCustomSection(section.id)}><Trash2 className="h-4 w-4 text-danger" /></Button></div></CardHeader>
          {openCustomId === section.id && <CardContent className="space-y-3 border-t pt-4">
            {section.entries.map((entry, index) => <Card key={entry.id} className="border-border bg-surface-muted/60">
              <CardHeader className="flex-row items-start justify-between gap-3 pb-3"><div className="min-w-0"><Badge className="border-border bg-card text-muted-foreground">Entry {index + 1}</Badge><CardTitle className="mt-2 truncate text-sm">{entry.title || "New custom entry"}</CardTitle><CardDescription>{entry.subtitle || "Add the details to display."}</CardDescription></div><div className="flex shrink-0 gap-1"><Button type="button" size="sm" variant="outline" onClick={() => setEditingEntryId(editingEntryId === entry.id ? null : entry.id)}>{editingEntryId === entry.id ? "Done" : "Edit"}</Button><Button type="button" size="icon" variant="ghost" aria-label="Move custom entry up" onClick={() => updateSection(section.id, { entries: move(section.entries, index, -1) })} disabled={index === 0}><ArrowUp className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" aria-label="Move custom entry down" onClick={() => updateSection(section.id, { entries: move(section.entries, index, 1) })} disabled={index === section.entries.length - 1}><ArrowDown className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" aria-label="Delete custom entry" onClick={() => updateSection(section.id, { entries: section.entries.filter((item) => item.id !== entry.id) })}><Trash2 className="h-4 w-4 text-danger" /></Button></div></CardHeader>
              {editingEntryId === entry.id && <CardContent className="grid gap-3 border-t pt-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor={`${entry.id}-title`}>Entry title</Label><Input id={`${entry.id}-title`} value={entry.title} onChange={(event) => updateCustomEntry(section, entry.id, { title: event.target.value })} /></div><div className="space-y-2"><Label htmlFor={`${entry.id}-subtitle`}>Subtitle</Label><Input id={`${entry.id}-subtitle`} value={entry.subtitle ?? ""} onChange={(event) => updateCustomEntry(section, entry.id, { subtitle: event.target.value })} /></div><div className="space-y-2"><Label htmlFor={`${entry.id}-startDate`}>Start date</Label><Input id={`${entry.id}-startDate`} value={entry.startDate ?? ""} onChange={(event) => updateCustomEntry(section, entry.id, { startDate: event.target.value })} /></div><div className="space-y-2"><Label htmlFor={`${entry.id}-endDate`}>End date</Label><Input id={`${entry.id}-endDate`} value={entry.endDate ?? ""} onChange={(event) => updateCustomEntry(section, entry.id, { endDate: event.target.value })} /></div><div className="space-y-2 sm:col-span-2"><Label htmlFor={`${entry.id}-bullets`}>Bullets</Label><Textarea id={`${entry.id}-bullets`} className="min-h-24" value={entry.bullets.join("\n")} onChange={(event) => updateCustomEntry(section, entry.id, { bullets: event.target.value.split("\n") })} placeholder="One item per line" /></div></CardContent>}
            </Card>)}
            <Button type="button" size="sm" variant="outline" onClick={() => addCustomEntry(section)}><Plus className="h-4 w-4" /> Add entry</Button>
          </CardContent>}
        </Card>)}
        {content.customSections.length < 3 && <Button id="add-custom-section-button" type="button" variant="outline" onClick={addCustomSection}><Plus className="h-4 w-4" /> Add custom section</Button>}
      </CardContent>
    </Card>
    <ConfirmDialog open={pendingDeleteCustom !== null} fallbackFocusId="add-custom-section-button" title="Remove custom section?" description="This removes the section and all of its entries from the resume." confirmLabel="Remove section" onCancel={() => setPendingDeleteCustom(null)} onConfirm={() => pendingDeleteCustom && deleteCustomSection(pendingDeleteCustom)} />
  </div>;
}
