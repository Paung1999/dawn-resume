import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Loader2, Plus, Sparkles, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import type { BuilderContent, BuilderSkillGroup } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { makeId, isPopulated, moveItem } from "@/components/builder-stage-rules";
import { Field, StageIntro } from "@/components/builder-stage-layout";

export const skillSuggestionColors = [
  "border-cyan-200 bg-cyan-50 text-cyan-950 hover:border-cyan-400 hover:bg-cyan-100 dark:border-cyan-800 dark:bg-cyan-950/50 dark:text-cyan-100 dark:hover:border-cyan-600 dark:hover:bg-cyan-900/60",
  "border-violet-200 bg-violet-50 text-violet-950 hover:border-violet-400 hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-950/50 dark:text-violet-100 dark:hover:border-violet-600 dark:hover:bg-violet-900/60",
  "border-amber-200 bg-amber-50 text-amber-950 hover:border-amber-400 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100 dark:hover:border-amber-600 dark:hover:bg-amber-900/60",
  "border-rose-200 bg-rose-50 text-rose-950 hover:border-rose-400 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-100 dark:hover:border-rose-600 dark:hover:bg-rose-900/60",
  "border-emerald-200 bg-emerald-50 text-emerald-950 hover:border-emerald-400 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100 dark:hover:border-emerald-600 dark:hover:bg-emerald-900/60",
  "border-blue-200 bg-blue-50 text-blue-950 hover:border-blue-400 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-100 dark:hover:border-blue-600 dark:hover:bg-blue-900/60"
];

export function SkillsStage({ resumeId, content, updateContent, errors }: { resumeId: string; content: BuilderContent; updateContent: (updater: (current: BuilderContent) => BuilderContent) => void; errors: string[] }) {
  const [role, setRole] = useState(content.contact.headline ?? "");
  const [targetGroupId, setTargetGroupId] = useState(content.skills[0]?.id ?? "");
  const suggestions = useMutation({ mutationFn: () => api.getBuilderSkillSuggestions(resumeId, { targetRole: role.trim() || undefined }) });
  const skillCount = content.skills.reduce((total, group) => total + group.items.filter(isPopulated).length, 0);
  const groupCount = content.skills.filter((group) => group.items.some(isPopulated)).length;
  const targetGroup = content.skills.find((group) => group.id === targetGroupId) ?? content.skills[0];
  const update = (id: string, patch: Partial<BuilderSkillGroup>) => updateContent((current) => ({ ...current, skills: current.skills.map((group) => group.id === id ? { ...group, ...patch } : group) }));
  const addGroup = () => {
    const id = makeId("skills");
    updateContent((current) => ({ ...current, skills: [...current.skills, { id, category: "", items: [] }] }));
    setTargetGroupId(id);
  };
  const remove = (id: string) => updateContent((current) => ({ ...current, skills: current.skills.filter((group) => group.id !== id) }));
  const move = (index: number, direction: -1 | 1) => updateContent((current) => ({ ...current, skills: moveItem(current.skills, index, direction) }));
  const isSuggestedSkillAdded = (name: string) => {
    const normalized = name.trim().toLowerCase();
    return content.skills.some((group) => group.items.some((item) => item.trim().toLowerCase() === normalized));
  };
  useEffect(() => {
    if (targetGroupId && content.skills.some((group) => group.id === targetGroupId)) return;
    setTargetGroupId(content.skills[0]?.id ?? "");
  }, [content.skills, targetGroupId]);

  const toggleSuggestion = (name: string) => updateContent((current) => {
    const normalized = name.trim().toLowerCase();
    const alreadyAdded = current.skills.some((group) => group.items.some((item) => item.trim().toLowerCase() === normalized));
    if (alreadyAdded) {
      return { ...current, skills: current.skills.map((group) => ({ ...group, items: group.items.filter((item) => item.trim().toLowerCase() !== normalized) })) };
    }

    const target = current.skills.find((group) => group.id === targetGroupId) ?? current.skills[0];
    if (!target) return current;
    return { ...current, skills: current.skills.map((group) => group.id === target.id ? { ...group, items: [...group.items.filter(isPopulated), name.trim()] } : group) };
  });

  return <StageIntro eyebrow="Step 4 of 7" title="What skills would you like to highlight?" description="Group the capabilities you can support, then use optional examples to find useful gaps worth considering." tip="Suggestions are recommendations, not facts. Add a skill only when your experience supports it." errors={errors}><div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]"><Card><CardHeader><CardTitle className="text-base">Your skills</CardTitle><CardDescription>Keep categories distinct so the final document stays easy to scan.</CardDescription><p className="text-xs text-muted-foreground">{skillCount} {skillCount === 1 ? "skill" : "skills"} across {groupCount} {groupCount === 1 ? "group" : "groups"} with saved items.</p></CardHeader><CardContent className="space-y-4">{content.skills.map((group, index) => <div key={group.id} className="rounded-xl border border-border p-4"><div className="flex items-start gap-2"><Field id={`${group.id}-category`} label="Category" hint="Optional"><Input id={`${group.id}-category`} value={group.category} onChange={(event) => update(group.id, { category: event.target.value })} placeholder="Languages or tools" /></Field><div className="mt-7 flex gap-1"><Button type="button" size="icon" variant="ghost" aria-label="Move skill group up" onClick={() => move(index, -1)} disabled={index === 0}><ArrowUp className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" aria-label="Move skill group down" onClick={() => move(index, 1)} disabled={index === content.skills.length - 1}><ArrowDown className="h-4 w-4" /></Button><Button type="button" size="icon" variant="ghost" aria-label="Delete skill group" onClick={() => remove(group.id)}><Trash2 className="h-4 w-4 text-danger" /></Button></div></div><div className="mt-3 space-y-2"><Label htmlFor={`${group.id}-items`}>Skills</Label><Textarea id={`${group.id}-items`} className="min-h-24" value={group.items.join(", ")} onChange={(event) => update(group.id, { items: event.target.value.split(",").map((item) => item.trim()) })} placeholder="React, TypeScript, PostgreSQL" /><p className="text-xs text-muted-foreground">Separate skills with commas.</p></div></div>)}<button id="builder-add-skill-group" type="button" onClick={addGroup} className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-input p-4 text-sm font-semibold text-brand hover:border-ring hover:bg-accent"><Plus className="h-4 w-4" /> Add skill group</button></CardContent></Card><Card className="border-brand-border bg-accent/50"><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Sparkles className="h-4 w-4 text-brand" /> Explore examples</CardTitle><CardDescription>Ask for role-aware suggestions. Nothing is added until you choose it.</CardDescription></CardHeader><CardContent className="space-y-4"><Field id="skills-role" label="Target role" hint="Optional"><Input id="skills-role" value={role} onChange={(event) => setRole(event.target.value)} placeholder="Target role" /></Field>{content.skills.length > 1 ? <div className="space-y-2"><Label htmlFor="skills-target-group">Add suggestions to</Label><select id="skills-target-group" value={targetGroup?.id ?? ""} onChange={(event) => setTargetGroupId(event.target.value)} className="flex h-11 w-full rounded-xl border border-input bg-field px-3 text-sm outline-none focus:ring-2 focus:ring-ring">{content.skills.map((group, index) => <option key={group.id} value={group.id}>{group.category.trim() || `Skill group ${index + 1}`}</option>)}</select><p className="text-xs text-muted-foreground">The AI category is only context; suggestions go to your selected group.</p></div> : content.skills.length === 1 ? <p className="rounded-xl border border-border bg-card/70 p-3 text-xs leading-5 text-accent-foreground">Suggestions will be added to <span className="font-semibold">{targetGroup?.category.trim() || "your skill group"}</span>. The AI category will not create a new group.</p> : <p className="rounded-xl border border-warning-border bg-warning-soft p-3 text-xs leading-5 text-warning" role="status">Create a skill group first. Suggestions will be added to the group you choose.</p>}<Button type="button" variant="outline" className="w-full bg-card" disabled={suggestions.isPending} onClick={() => suggestions.mutate()}>{suggestions.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Finding examples...</> : <><Sparkles className="h-4 w-4" /> Suggest skills</>}</Button>{suggestions.error && <div className="rounded-xl border border-danger-border bg-danger-soft p-3 text-sm text-danger" role="alert">Suggestions are unavailable right now. Your skills editor remains available.</div>}{suggestions.data && <div className="space-y-3">{suggestions.data.notice && <div className="rounded-xl border border-warning-border bg-warning-soft p-3 text-xs leading-5 text-warning" role="status">{suggestions.data.notice}</div>}<p className="text-xs leading-5 text-accent-foreground">{suggestions.data.summary}</p><p className="text-xs leading-5 text-accent-foreground/80">Click a skill to add it. Click it again to remove it.</p><div className="flex flex-wrap gap-2">{suggestions.data.suggestions.map((suggestion, index) => { const added = isSuggestedSkillAdded(suggestion.name); return <button key={suggestion.id} type="button" disabled={!targetGroup && !added} aria-pressed={added} aria-label={`${added ? "Remove" : "Add"} ${suggestion.name}`} onClick={() => toggleSuggestion(suggestion.name)} className={cn("rounded-full border px-3 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed", skillSuggestionColors[index % skillSuggestionColors.length], added && "opacity-45 saturate-50")}>{suggestion.name}</button>; })}</div></div>}</CardContent></Card></div></StageIntro>;
}
