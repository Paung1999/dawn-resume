import type { ReactNode } from "react";
import type { BuilderAwardEntry, BuilderCertificationEntry, BuilderContent, BuilderLayout, BuilderProjectEntry, BuilderResumeIssue } from "@/lib/types";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BuilderLanguagesCustomSections } from "@/components/builder-languages-custom-sections";
import { entryHasContent, makeId, moveItem, urlError } from "@/components/builder-stage-rules";
import { AddEntryButton, BulletEditor, Field, StageEntry, StageIntro, StageSection, useEntryEditing, type FocusRequest, type UpdateContent } from "@/components/builder-stage-layout";

/** The field an issue is about. */
function targetId({ location: { entryId, field } }: BuilderResumeIssue, content: BuilderContent) {
  if (!entryId) return "builder-add-project";
  const bullet = /^bullets\[(\d+)\]$/.exec(field);
  if (bullet) return content.projects.some((entry) => entry.id === entryId) ? `${entryId}-bullet-${bullet[1]}` : `${entryId}-bullets`;
  if (field.startsWith("technologies")) return `${entryId}-technologies`;
  if (field === "startDate") return `${entryId}-start`;
  if (field === "endDate") return `${entryId}-end`;
  if (field === "date") return `${entryId}-${content.certifications.some((entry) => entry.id === entryId) ? "issueDate" : "date"}`;
  if (field === "name" && content.awards.some((entry) => entry.id === entryId)) return `${entryId}-title`;
  if (field === "details") return `${entryId}-description`;
  return `${entryId}-${field}`;
}

export function BuilderAdditionalSectionsStage({ content, updateContent, focusRequest, layout, setLayout }: { content: BuilderContent; updateContent: UpdateContent; focusRequest: FocusRequest; layout: BuilderLayout; setLayout: (layout: BuilderLayout) => void }) {
  const editing = useEntryEditing(undefined, focusRequest, (issue) => targetId(issue, content));

  /** One section with a list of entries. */
  function section<Key extends "projects" | "certifications" | "awards">(key: Key, options: {
    title: string; description: string; kind: string; addId: string; create: () => BuilderContent[Key][number];
    summary: (entry: BuilderContent[Key][number]) => { title?: string; detail?: string; error?: string };
    fields: (entry: BuilderContent[Key][number], update: (patch: Partial<BuilderContent[Key][number]>) => void) => ReactNode;
  }) {
    type Entry = BuilderContent[Key][number];
    const entries = content[key] as Entry[];
    const change = (next: (current: Entry[]) => Entry[]) => updateContent((current) => ({ ...current, [key]: next(current[key] as Entry[]) }));
    return (
      <StageSection title={options.title} description={options.description}>
        {entries.map((entry, index) => (
          <StageEntry key={entry.id} entry={entry} kind={options.kind} {...options.summary(entry)} index={index} total={entries.length} editing={editing} addButtonId={options.addId} hasContent={entryHasContent(entry)} onMove={(direction) => change((current) => moveItem(current, index, direction))} onDelete={() => change((current) => current.filter((item) => item.id !== entry.id))}>
            {options.fields(entry, (patch) => change((current) => current.map((item) => item.id === entry.id ? { ...item, ...patch } : item)))}
          </StageEntry>
        ))}
        <AddEntryButton id={options.addId} onClick={() => { const entry = options.create(); change((current) => [...current, entry]); editing.open(entry.id); }}>{entries.length ? `Add another ${options.kind}` : `Add ${options.kind === "award" ? "an" : "a"} ${options.kind}`}</AddEntryButton>
      </StageSection>
    );
  }

  return (
    <StageIntro title="More sections" description="All optional. Add what makes your case stronger; empty sections stay off the page.">
      <div>
        {section("projects", {
          title: "Projects", description: "Work you can point to, with your part in it.", kind: "project", addId: "builder-add-project",
          create: (): BuilderProjectEntry => ({ id: makeId("project"), name: "", bullets: [], technologies: [] }),
          summary: (entry) => ({ title: entry.name || entry.role, detail: entry.name ? entry.role : undefined, error: urlError(entry.url) }),
          fields: (entry, update) => <>
            <Field id={`${entry.id}-name`} label="Project name"><Input id={`${entry.id}-name`} value={entry.name} onChange={(event) => update({ name: event.target.value })} /></Field>
            <Field id={`${entry.id}-role`} label="Your role"><Input id={`${entry.id}-role`} value={entry.role ?? ""} onChange={(event) => update({ role: event.target.value })} placeholder="Project lead" /></Field>
            <Field id={`${entry.id}-start`} label="Started"><Input id={`${entry.id}-start`} value={entry.startDate ?? ""} onChange={(event) => update({ startDate: event.target.value })} placeholder="Jan 2023" /></Field>
            <Field id={`${entry.id}-end`} label="Ended"><Input id={`${entry.id}-end`} value={entry.endDate ?? ""} onChange={(event) => update({ endDate: event.target.value })} placeholder="May 2024" /></Field>
            <Field id={`${entry.id}-url`} label="Web address" error={urlError(entry.url)} wide><Input id={`${entry.id}-url`} type="url" value={entry.url ?? ""} onChange={(event) => update({ url: event.target.value })} placeholder="https://example.com/project" aria-invalid={Boolean(urlError(entry.url))} /></Field>
            <Field id={`${entry.id}-technologies`} label="Technologies" hint="Separate them with commas." wide><Input id={`${entry.id}-technologies`} value={(entry.technologies ?? []).join(", ")} onChange={(event) => update({ technologies: event.target.value.split(",").map((item) => item.trim()) })} placeholder="React, TypeScript, Figma" /></Field>
            <Field id={`${entry.id}-description`} label="Description" hint="Optional" wide><Textarea id={`${entry.id}-description`} className="min-h-20" value={entry.description ?? ""} onChange={(event) => update({ description: event.target.value })} /></Field>
            <BulletEditor entryId={entry.id} bullets={entry.bullets} onChange={(bullets) => update({ bullets })} language={layout.spellcheckLanguage} placeholder="Built the checkout, used by…" />
          </>
        })}
        {section("certifications", {
          title: "Certifications", description: "Licenses and certificates an employer can check.", kind: "certification", addId: "builder-add-certification",
          create: (): BuilderCertificationEntry => ({ id: makeId("certification"), name: "", issuer: "" }),
          summary: (entry) => ({ title: entry.name || entry.issuer, detail: entry.name ? entry.issuer : undefined, error: urlError(entry.url) }),
          fields: (entry, update) => <>
            <Field id={`${entry.id}-name`} label="Certification"><Input id={`${entry.id}-name`} value={entry.name} onChange={(event) => update({ name: event.target.value })} /></Field>
            <Field id={`${entry.id}-issuer`} label="Issued by"><Input id={`${entry.id}-issuer`} value={entry.issuer} onChange={(event) => update({ issuer: event.target.value })} /></Field>
            <Field id={`${entry.id}-issueDate`} label="Issued"><Input id={`${entry.id}-issueDate`} value={entry.issueDate ?? entry.date ?? ""} onChange={(event) => update({ issueDate: event.target.value })} placeholder="2024" /></Field>
            <Field id={`${entry.id}-expiryDate`} label="Expires"><Input id={`${entry.id}-expiryDate`} value={entry.expiryDate ?? ""} onChange={(event) => update({ expiryDate: event.target.value })} placeholder="2027" /></Field>
            <Field id={`${entry.id}-credentialId`} label="Certificate number"><Input id={`${entry.id}-credentialId`} value={entry.credentialId ?? ""} onChange={(event) => update({ credentialId: event.target.value })} /></Field>
            <Field id={`${entry.id}-url`} label="Web address" error={urlError(entry.url)}><Input id={`${entry.id}-url`} type="url" value={entry.url ?? ""} onChange={(event) => update({ url: event.target.value })} placeholder="https://example.com/certificate" aria-invalid={Boolean(urlError(entry.url))} /></Field>
          </>
        })}
        {section("awards", {
          title: "Awards", description: "Recognition, with who gave it and why.", kind: "award", addId: "builder-add-award",
          create: (): BuilderAwardEntry => ({ id: makeId("award"), title: "" }),
          summary: (entry) => ({ title: entry.title || entry.name || entry.issuer, detail: entry.title || entry.name ? entry.issuer : undefined }),
          fields: (entry, update) => <>
            <Field id={`${entry.id}-title`} label="Award"><Input id={`${entry.id}-title`} value={entry.title || entry.name || ""} onChange={(event) => update({ title: event.target.value })} /></Field>
            <Field id={`${entry.id}-issuer`} label="Given by"><Input id={`${entry.id}-issuer`} value={entry.issuer ?? ""} onChange={(event) => update({ issuer: event.target.value })} /></Field>
            <Field id={`${entry.id}-date`} label="Date"><Input id={`${entry.id}-date`} value={entry.date ?? ""} onChange={(event) => update({ date: event.target.value })} placeholder="2024" /></Field>
            <Field id={`${entry.id}-description`} label="What it was for" wide><Textarea id={`${entry.id}-description`} className="min-h-20" value={entry.description ?? entry.details ?? ""} onChange={(event) => update({ description: event.target.value })} /></Field>
          </>
        })}
        <BuilderLanguagesCustomSections content={content} updateContent={updateContent} layout={layout} setLayout={setLayout} editing={editing} />
      </div>
    </StageIntro>
  );
}
