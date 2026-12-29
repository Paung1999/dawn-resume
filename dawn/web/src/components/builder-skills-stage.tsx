import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { BuilderContent, BuilderSkillGroup } from "@/lib/types";
import type { BuilderHints } from "@/lib/example-resumes";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { makeId, isPopulated, moveItem } from "@/components/builder-stage-rules";
import { AddEntryButton, Field, SELECT, StageIntro, StageNote, TextButton, type UpdateContent } from "@/components/builder-stage-layout";

const same = (name: string) => { const wanted = name.trim().toLowerCase(); return (item: string) => item.trim().toLowerCase() === wanted; };

export function SkillsStage({ resumeId, content, updateContent, hints }: { hints?: BuilderHints; resumeId: string; content: BuilderContent; updateContent: UpdateContent }) {
  const [role, setRole] = useState(content.contact.headline ?? "");
  const [chosenGroupId, setChosenGroupId] = useState("");
  const suggest = useMutation({ mutationFn: () => api.getBuilderSkillSuggestions(resumeId, { targetRole: role.trim() || undefined }) });
  const targetId = (content.skills.find((group) => group.id === chosenGroupId) ?? content.skills[0])?.id;
  const change = (next: (groups: BuilderSkillGroup[]) => BuilderSkillGroup[]) => updateContent((current) => ({ ...current, skills: next(current.skills) }));
  const update = (id: string, patch: Partial<BuilderSkillGroup>) => change((groups) => groups.map((group) => group.id === id ? { ...group, ...patch } : group));
  const isAdded = (name: string) => content.skills.some((group) => group.items.some(same(name)));

  const toggle = (name: string) => change((groups) => {
    if (groups.some((group) => group.items.some(same(name)))) return groups.map((group) => ({ ...group, items: group.items.filter((item) => !same(name)(item)) }));
    if (!groups.length) return [{ id: makeId("skills"), category: "", items: [name.trim()] }];
    return groups.map((group) => group.id === targetId ? { ...group, items: [...group.items.filter(isPopulated), name.trim()] } : group);
  });

  return (
    <StageIntro title="Skills" description="Put related skills together, and list only what you'd be happy to be asked about.">
      <div className="border-t border-foreground">
        {content.skills.map((group, index) => (
          <div key={group.id} data-entry={group.id} role="group" aria-label={group.category.trim() || `Group ${index + 1}`} className="border-b border-border pb-3 pt-[1.375rem]">
            <div className="space-y-[1.125rem]">
              <Field id={`${group.id}-category`} label="Group name" hint="Optional"><Input id={`${group.id}-category`} value={group.category} onChange={(event) => update(group.id, { category: event.target.value })} placeholder="Languages or tools" /></Field>
              <Field id={`${group.id}-items`} label="Skills" hint="Separate them with commas."><Textarea id={`${group.id}-items`} className="min-h-20 [field-sizing:content]" value={group.items.join(", ")} onChange={(event) => update(group.id, { items: event.target.value.split(",").map((item) => item.trim()) })} placeholder={hints?.skills[group.id] ?? "React, TypeScript, PostgreSQL"} /></Field>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-6">
              {index > 0 && <TextButton aria-label="Move skill group up" onClick={() => change((groups) => moveItem(groups, index, -1))}>Move up</TextButton>}
              {index < content.skills.length - 1 && <TextButton aria-label="Move skill group down" onClick={() => change((groups) => moveItem(groups, index, 1))}>Move down</TextButton>}
              <TextButton aria-label="Delete skill group" className="ml-auto text-danger" onClick={() => { change((groups) => groups.filter((item) => item.id !== group.id)); document.getElementById("builder-add-skill-group")?.focus(); }}>Delete</TextButton>
            </div>
          </div>
        ))}
      </div>
      <AddEntryButton id="builder-add-skill-group" onClick={() => change((groups) => [...groups, { id: makeId("skills"), category: "", items: [] }])}>{content.skills.length ? "Add another group" : "Add a group"}</AddEntryButton>

      <section className="mt-8 bg-secondary p-5" aria-labelledby="skill-ideas-heading">
        <h2 id="skill-ideas-heading" className="text-[1.375rem] font-semibold leading-tight">Need ideas?</h2>
        <p className="mt-1 text-muted-foreground">See skills that are common for a role. Add only the ones you have.</p>
        <div className="mt-4 space-y-[1.125rem]">
          <Field id="skills-role" label="Role"><Input id="skills-role" value={role} onChange={(event) => setRole(event.target.value)} /></Field>
          {content.skills.length > 1 && <Field id="skills-target-group" label="Add them to"><select id="skills-target-group" value={targetId} onChange={(event) => setChosenGroupId(event.target.value)} className={SELECT}>{content.skills.map((group, index) => <option key={group.id} value={group.id}>{group.category.trim() || `Group ${index + 1}`}</option>)}</select></Field>}
          <Button type="button" variant="outline" className="text-base" disabled={suggest.isPending} onClick={() => suggest.mutate()}>{suggest.isPending ? "Thinking..." : "Suggest skills"}</Button>
        </div>
        {suggest.isError && <StageNote role="alert">Suggestions aren't available right now. You can keep adding your own skills.</StageNote>}
        {suggest.data && (
          <div className="mt-4">
            {suggest.data.notice && <p role="status" className="mb-3 text-muted-foreground">{suggest.data.notice}</p>}
            {suggest.data.suggestions.length === 0 && <p role="status">No new skills came back. Try another role.</p>}
            <div className="flex flex-wrap gap-2">
              {suggest.data.suggestions.map(({ id, name }) => {
                const added = isAdded(name);
                return <button key={id} type="button" aria-pressed={added} onClick={() => toggle(name)} className={cn("min-h-11 rounded-control border px-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background", added ? "border-brand bg-brand font-semibold text-brand-foreground" : "border-foreground bg-field hover:bg-accent")}>{name}</button>;
              })}
            </div>
          </div>
        )}
      </section>
    </StageIntro>
  );
}
