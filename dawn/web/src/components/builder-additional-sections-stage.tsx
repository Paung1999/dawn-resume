import { useEffect, useState } from "react";
import { scrollBehavior } from "@/lib/motion";
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import type { BuilderAwardEntry, BuilderCertificationEntry, BuilderContent, BuilderProjectEntry, BuilderResumeIssue } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { BuilderLanguagesCustomSections } from "@/components/builder-languages-custom-sections";
import type { BuilderLayout } from "@/lib/types";

type SectionKey = "projects" | "certifications" | "awards";
type FocusRequest = { issue: BuilderResumeIssue; token: number } | null;

function makeId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function populated(value: string | undefined) {
  return Boolean(value?.trim());
}

function entryHasContent(entry: object) {
  return Object.entries(entry).some(([key, value]) => {
    if (key === "id" || typeof value === "boolean") return false;
    return Array.isArray(value) ? value.some((item) => typeof item === "string" && populated(item)) : typeof value === "string" && populated(value);
  });
}

function moveItem<T>(items: T[], index: number, direction: -1 | 1) {
  const target = index + direction;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target]!, next[index]!];
  return next;
}

function targetId(issue: BuilderResumeIssue, content: BuilderContent) {
  const { entryId, field } = issue.location;
  if (!entryId) return "additional-sections-projects";
  const bullet = /^bullets\[(\d+)\]$/.exec(field);
  if (bullet && content.customSections.some((section) => section.entries.some((entry) => entry.id === entryId))) return `${entryId}-bullets`;
  if (bullet) return `${entryId}-bullet-${bullet[1]}`;
  const technology = /^technologies(?:\[(\d+)\])?$/.exec(field);
  if (technology) return `${entryId}-technologies`;
  if (field === "startDate") return `${entryId}-start`;
  if (field === "endDate") return `${entryId}-end`;
  if (field === "date") return `${entryId}-${content.certifications.some((entry) => entry.id === entryId) ? "issueDate" : "date"}`;
  if (field === "name" && content.awards.some((entry) => entry.id === entryId)) return `${entryId}-title`;
  if (field === "details" && content.awards.some((entry) => entry.id === entryId)) return `${entryId}-description`;
  if (field === "details") return `${entryId}-description`;
  return `${entryId}-${field}`;
}

export function BuilderAdditionalSectionsStage({
  content, updateContent, errors, focusRequest, layout, setLayout
}: {
  content: BuilderContent;
  updateContent: (updater: (current: BuilderContent) => BuilderContent) => void;
  errors: string[];
  focusRequest: FocusRequest;
  layout: BuilderLayout;
  setLayout: (layout: BuilderLayout) => void;
}) {
  const [openSection, setOpenSection] = useState<SectionKey | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingRemoval, setPendingRemoval] = useState<SectionKey | null>(null);

  const sections: Array<{ key: SectionKey; title: string; description: string; count: number }> = [
    { key: "projects", title: "Projects", description: "Showcase selected work, your role, technologies, and outcomes.", count: content.projects.length },
    { key: "certifications", title: "Certifications", description: "List credentials with issuer and issue or expiry dates.", count: content.certifications.length },
    { key: "awards", title: "Awards", description: "Add recognition with the organization and a short description.", count: content.awards.length }
  ];

  useEffect(() => {
    const issue = focusRequest?.issue;
    const id = issue?.location.entryId;
    if (issue?.location.step !== "additional" || !id) return;
    const section: SectionKey | undefined = content.projects.some((entry) => entry.id === id) ? "projects"
      : content.certifications.some((entry) => entry.id === id) ? "certifications"
      : content.awards.some((entry) => entry.id === id) ? "awards" : undefined;
    if (section) {
      setOpenSection(section);
      setEditingId(id);
    }
  }, [content.awards, content.certifications, content.projects, focusRequest]);

  useEffect(() => {
    if (focusRequest?.issue.location.step !== "additional") return;
    let secondFrame = 0;
    const frame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        const target = document.getElementById(targetId(focusRequest.issue, content))
          ?? document.querySelector<HTMLElement>("#additional-sections-stage button");
        target?.focus();
        target?.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
      });
    });
    return () => { window.cancelAnimationFrame(frame); window.cancelAnimationFrame(secondFrame); };
  }, [focusRequest, openSection, editingId]);

  const addProject = () => {
    const entry: BuilderProjectEntry = { id: makeId("project"), name: "", bullets: [], technologies: [] };
    updateContent((current) => ({ ...current, projects: [...current.projects, entry] }));
    setOpenSection("projects");
    setEditingId(entry.id);
  };
  const addCertification = () => {
    const entry: BuilderCertificationEntry = { id: makeId("certification"), name: "", issuer: "" };
    updateContent((current) => ({ ...current, certifications: [...current.certifications, entry] }));
    setOpenSection("certifications");
    setEditingId(entry.id);
  };
  const addAward = () => {
    const entry: BuilderAwardEntry = { id: makeId("award"), title: "" };
    updateContent((current) => ({ ...current, awards: [...current.awards, entry] }));
    setOpenSection("awards");
    setEditingId(entry.id);
  };

  const updateProject = (id: string, patch: Partial<BuilderProjectEntry>) => updateContent((current) => ({ ...current, projects: current.projects.map((entry) => entry.id === id ? { ...entry, ...patch } : entry) }));
  const updateCertification = (id: string, patch: Partial<BuilderCertificationEntry>) => updateContent((current) => ({ ...current, certifications: current.certifications.map((entry) => entry.id === id ? { ...entry, ...patch } : entry) }));
  const updateAward = (id: string, patch: Partial<BuilderAwardEntry>) => updateContent((current) => ({ ...current, awards: current.awards.map((entry) => entry.id === id ? { ...entry, ...patch } : entry) }));

  const requestRemove = (key: SectionKey) => {
    const entries = content[key];
    if (entries.some(entryHasContent)) setPendingRemoval(key);
    else clearSection(key);
  };
  const clearSection = (key: SectionKey) => {
    updateContent((current) => ({ ...current, [key]: [] }));
    setOpenSection(null);
    setEditingId(null);
    setPendingRemoval(null);
  };

  const addBullet = (entry: BuilderProjectEntry) => updateProject(entry.id, { bullets: [...entry.bullets, ""] });
  const updateBullet = (entry: BuilderProjectEntry, index: number, value: string) => updateProject(entry.id, { bullets: entry.bullets.map((bullet, bulletIndex) => bulletIndex === index ? value : bullet) });
  const removeBullet = (entry: BuilderProjectEntry, index: number) => updateProject(entry.id, { bullets: entry.bullets.filter((_, bulletIndex) => bulletIndex !== index) });

  return (
    <div id="additional-sections-stage" className="mx-auto w-full max-w-4xl">
      <p className="eyebrow">Step 5 of 7 · Optional</p>
      <h1 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl">Additional sections</h1>
      <p className="mt-3 max-w-3xl text-base leading-7 text-muted-foreground">Add projects, certifications, or awards when they strengthen the story you want this resume to tell.</p>
      <div className="mt-6 flex max-w-3xl items-start gap-3 rounded-2xl border border-brand-border bg-accent p-4 text-sm leading-6 text-accent-foreground"><span aria-hidden="true" className="mt-0.5 text-brand">i</span><p>These sections are optional. Empty entries stay out of the resume document.</p></div>
      {errors.length > 0 && <div className="mt-5 max-w-3xl rounded-2xl border border-danger-border bg-danger-soft p-4 text-sm text-danger" role="alert"><p className="font-medium">A few details need your attention</p><ul className="mt-2 list-disc space-y-1 pl-5">{Array.from(new Set(errors)).map((error) => <li key={error}>{error}</li>)}</ul></div>}
      <div className="mt-8 space-y-4">
        {sections.map((section) => {
          const isOpen = openSection === section.key;
          const countLabel = `${section.count} ${section.count === 1 ? "entry" : "entries"}`;
          return <Card key={section.key} className="border-border">
            <CardHeader className="flex-row items-center justify-between gap-4 pb-4">
              <button id={`additional-section-toggle-${section.key}`} type="button" className="min-w-0 flex-1 text-left" onClick={() => setOpenSection(isOpen ? null : section.key)} aria-expanded={isOpen}>
                <CardTitle className="flex items-center gap-2 text-base">{section.title}<Badge className="border-border bg-surface-muted text-muted-foreground">{countLabel}</Badge></CardTitle>
                <CardDescription className="mt-1">{section.description}</CardDescription>
              </button>
              <Button type="button" variant="outline" size="sm" onClick={() => setOpenSection(isOpen ? null : section.key)} aria-expanded={isOpen}>{isOpen ? <><ChevronUp className="h-4 w-4" /> Hide</> : <><ChevronDown className="h-4 w-4" /> Open</>}</Button>
            </CardHeader>
            {isOpen && <CardContent className="space-y-4 border-t pt-5">
              {section.key === "projects" && <>
                {content.projects.map((entry, index) => <Card key={entry.id} className="border-border bg-surface-muted/60">
                  <CardHeader className="flex-row items-start justify-between gap-3 pb-4">
                    <div className="min-w-0"><Badge className="border-border bg-card text-muted-foreground">Project {index + 1}</Badge><CardTitle className="mt-3 truncate text-base">{entry.name || entry.role || "New project entry"}</CardTitle><CardDescription className="mt-1">{entry.role || entry.url || "Add the saved details you want employers to see."}</CardDescription></div>
                    <EntryActions label="project" index={index} total={content.projects.length} editing={editingId === entry.id} onEdit={() => setEditingId(editingId === entry.id ? null : entry.id)} onMove={(direction) => updateContent((current) => ({ ...current, projects: moveItem(current.projects, index, direction) }))} onDelete={() => { updateContent((current) => ({ ...current, projects: current.projects.filter((item) => item.id !== entry.id) })); setEditingId(null); }} />
                  </CardHeader>
                  {editingId === entry.id && <CardContent className="grid gap-4 border-t pt-5 sm:grid-cols-2">
                    <Field id={`${entry.id}-name`} label="Project name"><Input id={`${entry.id}-name`} value={entry.name} onChange={(event) => updateProject(entry.id, { name: event.target.value })} placeholder="Customer onboarding redesign" /></Field>
                    <Field id={`${entry.id}-role`} label="Your role"><Input id={`${entry.id}-role`} value={entry.role ?? ""} onChange={(event) => updateProject(entry.id, { role: event.target.value })} placeholder="Project lead" /></Field>
                    <Field id={`${entry.id}-url`} label="Project URL"><Input id={`${entry.id}-url`} type="url" value={entry.url ?? ""} onChange={(event) => updateProject(entry.id, { url: event.target.value })} placeholder="https://example.com/project" /></Field>
                    <div className="grid grid-cols-2 gap-3"><Field id={`${entry.id}-start`} label="Start date"><Input id={`${entry.id}-start`} value={entry.startDate ?? ""} onChange={(event) => updateProject(entry.id, { startDate: event.target.value })} placeholder="Jan 2023" /></Field><Field id={`${entry.id}-end`} label="End date"><Input id={`${entry.id}-end`} value={entry.endDate ?? ""} onChange={(event) => updateProject(entry.id, { endDate: event.target.value })} placeholder="May 2024" /></Field></div>
                    <Field id={`${entry.id}-technologies`} label="Technologies" hint="Separate technologies with commas."><Textarea id={`${entry.id}-technologies`} className="min-h-20" value={(entry.technologies ?? []).join(", ")} onChange={(event) => updateProject(entry.id, { technologies: event.target.value.split(",").map((item) => item.trim()) })} placeholder="React, TypeScript, Figma" /></Field>
                    <Field id={`${entry.id}-description`} label="Additional details" hint="Kept for older project notes; optional."><Textarea id={`${entry.id}-description`} className="min-h-20" value={entry.description ?? ""} onChange={(event) => updateProject(entry.id, { description: event.target.value })} placeholder="Brief context about the project" /></Field>
                    <div className="space-y-3 sm:col-span-2"><div className="flex items-center justify-between gap-3"><div><Label>Project bullets</Label><p className="mt-1 text-xs text-muted-foreground">Describe your contributions and outcomes.</p></div><Button type="button" size="sm" variant="outline" onClick={() => addBullet(entry)}><Plus className="h-4 w-4" /> Add bullet</Button></div>{entry.bullets.map((bullet, bulletIndex) => <div key={`${entry.id}-bullet-${bulletIndex}`} className="flex items-start gap-2"><Textarea id={`${entry.id}-bullet-${bulletIndex}`} aria-label={`Project bullet ${bulletIndex + 1}`} className="min-h-16" value={bullet} onChange={(event) => updateBullet(entry, bulletIndex, event.target.value)} placeholder="Describe a contribution or outcome" /><Button type="button" size="icon" variant="ghost" aria-label={`Delete project bullet ${bulletIndex + 1}`} onClick={() => removeBullet(entry, bulletIndex)}><Trash2 className="h-4 w-4 text-danger" /></Button></div>)}</div>
                  </CardContent>}
                </Card>)}
                <button id="additional-sections-projects" type="button" onClick={addProject} className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-input p-4 text-sm font-semibold text-brand hover:border-ring hover:bg-accent"><Plus className="h-4 w-4" /> Add project</button>
              </>}
              {section.key === "certifications" && <>
                {content.certifications.map((entry, index) => <Card key={entry.id} className="border-border bg-surface-muted/60">
                  <CardHeader className="flex-row items-start justify-between gap-3 pb-4"><div className="min-w-0"><Badge className="border-border bg-card text-muted-foreground">Certification {index + 1}</Badge><CardTitle className="mt-3 truncate text-base">{entry.name || entry.issuer || "New certification entry"}</CardTitle><CardDescription className="mt-1">{entry.issuer || entry.issueDate || entry.date || "Add the saved details you want employers to see."}</CardDescription></div><EntryActions label="certification" index={index} total={content.certifications.length} editing={editingId === entry.id} onEdit={() => setEditingId(editingId === entry.id ? null : entry.id)} onMove={(direction) => updateContent((current) => ({ ...current, certifications: moveItem(current.certifications, index, direction) }))} onDelete={() => { updateContent((current) => ({ ...current, certifications: current.certifications.filter((item) => item.id !== entry.id) })); setEditingId(null); }} /></CardHeader>
                  {editingId === entry.id && <CardContent className="grid gap-4 border-t pt-5 sm:grid-cols-2"><Field id={`${entry.id}-name`} label="Certification"><Input id={`${entry.id}-name`} value={entry.name} onChange={(event) => updateCertification(entry.id, { name: event.target.value })} placeholder="Cloud Security Professional" /></Field><Field id={`${entry.id}-issuer`} label="Issuing organization"><Input id={`${entry.id}-issuer`} value={entry.issuer} onChange={(event) => updateCertification(entry.id, { issuer: event.target.value })} placeholder="Certifying organization" /></Field><Field id={`${entry.id}-issueDate`} label="Issue date"><Input id={`${entry.id}-issueDate`} value={entry.issueDate ?? entry.date ?? ""} onChange={(event) => updateCertification(entry.id, { issueDate: event.target.value })} placeholder="2024" /></Field><Field id={`${entry.id}-expiryDate`} label="Expiry date"><Input id={`${entry.id}-expiryDate`} value={entry.expiryDate ?? ""} onChange={(event) => updateCertification(entry.id, { expiryDate: event.target.value })} placeholder="2027 (optional)" /></Field><Field id={`${entry.id}-credentialId`} label="Credential ID"><Input id={`${entry.id}-credentialId`} value={entry.credentialId ?? ""} onChange={(event) => updateCertification(entry.id, { credentialId: event.target.value })} placeholder="Credential identifier" /></Field><Field id={`${entry.id}-url`} label="Credential URL"><Input id={`${entry.id}-url`} type="url" value={entry.url ?? ""} onChange={(event) => updateCertification(entry.id, { url: event.target.value })} placeholder="https://example.com/credential" /></Field></CardContent>}
                </Card>)}
                <button id="additional-sections-certifications" type="button" onClick={addCertification} className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-input p-4 text-sm font-semibold text-brand hover:border-ring hover:bg-accent"><Plus className="h-4 w-4" /> Add certification</button>
              </>}
              {section.key === "awards" && <>
                {content.awards.map((entry, index) => <Card key={entry.id} className="border-border bg-surface-muted/60">
                  <CardHeader className="flex-row items-start justify-between gap-3 pb-4"><div className="min-w-0"><Badge className="border-border bg-card text-muted-foreground">Award {index + 1}</Badge><CardTitle className="mt-3 truncate text-base">{entry.title || entry.name || entry.issuer || "New award entry"}</CardTitle><CardDescription className="mt-1">{entry.issuer || entry.date || "Add the saved details you want employers to see."}</CardDescription></div><EntryActions label="award" index={index} total={content.awards.length} editing={editingId === entry.id} onEdit={() => setEditingId(editingId === entry.id ? null : entry.id)} onMove={(direction) => updateContent((current) => ({ ...current, awards: moveItem(current.awards, index, direction) }))} onDelete={() => { updateContent((current) => ({ ...current, awards: current.awards.filter((item) => item.id !== entry.id) })); setEditingId(null); }} /></CardHeader>
                  {editingId === entry.id && <CardContent className="grid gap-4 border-t pt-5 sm:grid-cols-2"><Field id={`${entry.id}-title`} label="Award"><Input id={`${entry.id}-title`} value={entry.title || entry.name || ""} onChange={(event) => updateAward(entry.id, { title: event.target.value })} placeholder="Innovation Award" /></Field><Field id={`${entry.id}-issuer`} label="Issuing organization"><Input id={`${entry.id}-issuer`} value={entry.issuer ?? ""} onChange={(event) => updateAward(entry.id, { issuer: event.target.value })} placeholder="Organization" /></Field><Field id={`${entry.id}-date`} label="Date"><Input id={`${entry.id}-date`} value={entry.date ?? ""} onChange={(event) => updateAward(entry.id, { date: event.target.value })} placeholder="2024" /></Field><Field id={`${entry.id}-description`} label="Description"><Textarea id={`${entry.id}-description`} className="min-h-20" value={entry.description ?? entry.details ?? ""} onChange={(event) => updateAward(entry.id, { description: event.target.value })} placeholder="Why the recognition was awarded" /></Field></CardContent>}
                </Card>)}
                <button id="additional-sections-awards" type="button" onClick={addAward} className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-input p-4 text-sm font-semibold text-brand hover:border-ring hover:bg-accent"><Plus className="h-4 w-4" /> Add award</button>
              </>}
              <div className="flex justify-end border-t pt-4"><Button type="button" variant="ghost" className="text-danger hover:bg-danger-soft hover:text-danger" onClick={() => requestRemove(section.key)}><Trash2 className="h-4 w-4" /> Remove section</Button></div>
            </CardContent>}
          </Card>;
        })}
      </div>
      <BuilderLanguagesCustomSections content={content} updateContent={updateContent} layout={layout} setLayout={setLayout} focusRequest={focusRequest} />
      <ConfirmDialog open={pendingRemoval !== null} fallbackFocusId={pendingRemoval ? `additional-section-toggle-${pendingRemoval}` : undefined} title={`Remove ${sections.find((section) => section.key === pendingRemoval)?.title ?? "section"}?`} description="This removes every saved entry in this section from your resume." confirmLabel="Remove section" onCancel={() => setPendingRemoval(null)} onConfirm={() => { if (pendingRemoval) clearSection(pendingRemoval); }} />
    </div>
  );
}

function EntryActions({ label, index, total, editing, onEdit, onMove, onDelete }: { label: string; index: number; total: number; editing: boolean; onEdit: () => void; onMove: (direction: -1 | 1) => void; onDelete: () => void }) {
  return <div className="flex shrink-0 gap-1"><Button type="button" size="sm" variant="outline" onClick={onEdit} aria-expanded={editing}>{editing ? "Done" : "Edit"}</Button><Button type="button" size="icon" variant="ghost" aria-label={`Move ${label} up`} onClick={() => onMove(-1)} disabled={index === 0}><ArrowUp className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" aria-label={`Move ${label} down`} onClick={() => onMove(1)} disabled={index === total - 1}><ArrowDown className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" aria-label={`Delete ${label}`} onClick={onDelete}><Trash2 className="h-4 w-4 text-danger" /></Button></div>;
}

function Field({ label, id, children, hint }: { label: string; id: string; children: React.ReactNode; hint?: string }) {
  return <div className="space-y-2"><Label htmlFor={id}>{label}</Label>{children}{hint && <p className="text-xs text-muted-foreground">{hint}</p>}</div>;
}
