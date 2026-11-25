import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, Info, Loader2, Sparkles } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { usePageTitle } from "@/lib/use-page-title";
import { cn, formatDate } from "@/lib/utils";
import type { BuilderArrivalState, BuilderContent, TailorSuggestions } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const NEW_GROUP = "__new__";
const ACRONYMS = new Set(["sql", "aws", "gcp", "gaap", "ifrs", "cpa", "acca", "seo", "crm", "erp", "kpi", "ux", "ui", "qa", "hr", "api", "html", "css", "sap", "bi", "ai", "ml", "nlp", "etl"]);

/** Turns a keyword such as "accounts payable" or "sql" into how it would appear on a resume. */
function skillLabel(term: string) {
  return term.split(" ").map((word) => {
    if (ACRONYMS.has(word) || word.includes("/")) return word.toUpperCase();
    return word.charAt(0).toUpperCase() + word.slice(1);
  }).join(" ");
}

type SkillChoice = { label: string; groupId: string };
type BulletChoice = { keyword: string; text: string };

/** The checked content with the user's chosen skills and rewordings applied. */
function applyChoices(base: BuilderContent, skills: Map<string, SkillChoice>, bullets: Map<string, BulletChoice>): BuilderContent {
  const groups = base.skills.map((group) => ({ ...group, items: [...group.items] }));
  for (const choice of skills.values()) {
    const label = choice.label.trim();
    if (!label) continue;
    let group = groups.find((candidate) => candidate.id === choice.groupId);
    if (!group) {
      group = groups.find((candidate) => candidate.id === "skills-tailored");
      if (!group) {
        group = { id: "skills-tailored", category: "Skills", items: [] };
        groups.push(group);
      }
    }
    if (!group.items.some((item) => item.toLowerCase() === label.toLowerCase())) group.items.push(label);
  }
  const experience = base.experience.map((entry) => ({
    ...entry,
    bullets: entry.bullets?.map((bullet, index) => bullets.get(`${entry.id}:${index}`)?.text ?? bullet)
  }));
  return { ...base, skills: groups, experience };
}

function ImportanceBadge({ importance }: { importance: TailorSuggestions["keywords"][number]["importance"] }) {
  if (importance === "required") return <Badge className="border-danger-border bg-danger-soft text-danger">Required</Badge>;
  if (importance === "preferred") return <Badge className="border-border bg-surface-muted text-muted-foreground">Nice to have</Badge>;
  return null;
}

function TailorForm({ data }: { data: TailorSuggestions }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { base } = data;
  const [skills, setSkills] = useState<Map<string, SkillChoice>>(() => new Map());
  const [bullets, setBullets] = useState<Map<string, BulletChoice>>(() => new Map());
  const defaultName = `${base.resumeName} — ${base.jobTitle}${base.company ? ` at ${base.company}` : ""}`.slice(0, 120);
  const [name, setName] = useState(defaultName);
  const defaultGroup = data.skillGroups[0]?.id ?? NEW_GROUP;

  const content = useMemo(() => applyChoices(base.content, skills, bullets), [base.content, skills, bullets]);
  const changeCount = [...skills.values()].filter((choice) => choice.label.trim()).length + bullets.size;

  const toggleSkill = (term: string) => setSkills((current) => {
    const next = new Map(current);
    if (next.has(term)) next.delete(term); else next.set(term, { label: skillLabel(term), groupId: defaultGroup });
    return next;
  });
  const updateSkill = (term: string, change: Partial<SkillChoice>) => setSkills((current) => {
    const next = new Map(current);
    const existing = next.get(term);
    if (existing) next.set(term, { ...existing, ...change });
    return next;
  });
  // One wording per bullet: choosing a new one for the same bullet replaces the old choice.
  const toggleBullet = (key: string, choice: BulletChoice) => setBullets((current) => {
    const next = new Map(current);
    if (next.get(key)?.text === choice.text) next.delete(key); else next.set(key, choice);
    return next;
  });

  const create = useMutation({
    mutationFn: () => api.createBuilderResume({
      name: name.trim() || defaultName,
      content,
      layout: base.layout,
      tailoredFromAnalysisId: base.analysisId
    }),
    onSuccess: async (resume) => {
      await queryClient.invalidateQueries({ queryKey: ["builder-resumes"] });
      const state: BuilderArrivalState = {
        notice: `Tailored for ${base.jobTitle}. Your original resume is unchanged. Check the copy against the job to see the difference.`,
        checkJob: { id: base.jobDescriptionId, title: base.jobTitle }
      };
      navigate(`/app/resumes/${resume.id}/build/skills`, { state });
    }
  });

  const showRewordNote = data.source === "deterministic" && data.keywords.length > 0 && data.bulletSuggestions.length === 0;

  return (
    <div className="space-y-6">
      <p className="flex items-start gap-2 rounded-xl border bg-surface-muted p-3 text-sm text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        Based on {base.resumeName}, version {base.versionNumber}, checked {formatDate(base.checkedAt)}. Your original resume stays unchanged.
      </p>
      {data.notice && <p className="flex items-start gap-2 rounded-xl border border-warning-border bg-warning-soft p-3 text-sm text-warning"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{data.notice}</p>}
      {showRewordNote && <p className="flex items-start gap-2 rounded-xl border bg-surface-muted p-3 text-sm text-muted-foreground"><Sparkles className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />Rewording bullets needs an AI provider, so only the Skills option is shown.</p>}

      {data.keywords.length === 0 ? (
        <Card><CardContent className="flex flex-col items-center py-12 text-center"><Check className="h-8 w-8 text-brand" aria-hidden="true" /><p className="mt-3 font-medium">This resume already covers the job's keywords</p><p className="mt-1 text-sm text-muted-foreground">There is nothing for dawn to suggest adding.</p><Link to={`/app/analyses/${base.analysisId}`} className={cn(buttonVariants({ variant: "outline" }), "mt-5")}>Back to the report</Link></CardContent></Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Missing keywords</CardTitle>
            <CardDescription>Only add a keyword when it is true for you. Required ones come first.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.keywords.map((keyword) => {
              const skill = skills.get(keyword.term);
              const rewordings = data.bulletSuggestions.filter((suggestion) => suggestion.keyword === keyword.term);
              const inputId = `skill-${keyword.term.replace(/[^a-z0-9]+/gi, "-")}`;
              return (
                <section key={keyword.term} aria-label={keyword.term} className="rounded-xl border bg-surface-muted p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-medium">{keyword.term}</h3>
                    <ImportanceBadge importance={keyword.importance} />
                  </div>
                  <label className="mt-3 flex items-start gap-3 text-sm">
                    <input type="checkbox" checked={Boolean(skill)} onChange={() => toggleSkill(keyword.term)} className="mt-0.5 h-4 w-4 shrink-0 accent-[hsl(var(--brand))]" />
                    <span>I have this skill. Add it to my Skills.</span>
                  </label>
                  {skill && (
                    <div className="mt-3 grid gap-3 pl-7 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor={inputId}>Written as</Label>
                        <Input id={inputId} value={skill.label} maxLength={120} onChange={(event) => updateSkill(keyword.term, { label: event.target.value })} />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor={`${inputId}-group`}>Skills group</Label>
                        <select id={`${inputId}-group`} className="flex h-10 w-full rounded-xl border border-input bg-field px-3 text-sm outline-none focus:ring-2 focus:ring-ring" value={skill.groupId} onChange={(event) => updateSkill(keyword.term, { groupId: event.target.value })}>
                          {data.skillGroups.map((group) => <option key={group.id} value={group.id}>{group.category}</option>)}
                          <option value={NEW_GROUP}>New "Skills" group</option>
                        </select>
                      </div>
                    </div>
                  )}
                  {rewordings.map((suggestion) => {
                    const key = `${suggestion.experienceId}:${suggestion.bulletIndex}`;
                    const chosen = bullets.get(key)?.text === suggestion.text;
                    return (
                      <div key={`${key}-${suggestion.text}`} className={cn("mt-3 rounded-lg border bg-card p-3 text-sm", chosen && "border-brand-border")}>
                        <p className="text-xs font-medium text-muted-foreground">Reword an experience bullet</p>
                        <p className="mt-2 text-muted-foreground"><span className="sr-only">Now: </span><del>{suggestion.original}</del></p>
                        <p className="mt-1"><span className="sr-only">Suggested: </span>{suggestion.text}</p>
                        <Button type="button" size="sm" variant={chosen ? "default" : "outline"} className="mt-3" aria-pressed={chosen} onClick={() => toggleBullet(key, { keyword: keyword.term, text: suggestion.text })}>
                          {chosen ? <><Check className="h-4 w-4" /> Using this wording</> : "Use this wording"}
                        </Button>
                      </div>
                    );
                  })}
                </section>
              );
            })}
          </CardContent>
        </Card>
      )}

      {data.keywords.length > 0 && (
        <form
          className="sticky bottom-4 z-20 flex flex-col gap-3 rounded-2xl border border-border bg-card/95 p-3 shadow-xl shadow-slate-900/10 backdrop-blur sm:flex-row sm:items-end sm:gap-4 sm:p-5"
          onSubmit={(event) => { event.preventDefault(); create.mutate(); }}
        >
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label htmlFor="tailor-name">Copy name <span className="font-normal text-muted-foreground">(only you see this)</span></Label>
            <Input id="tailor-name" value={name} maxLength={120} onChange={(event) => setName(event.target.value)} autoComplete="off" />
            <p className="text-xs text-muted-foreground" aria-live="polite">{changeCount === 0 ? "Choose at least one change to make a copy." : `${changeCount} change${changeCount === 1 ? "" : "s"} will be made in the copy.`}</p>
            {create.error && <p className="text-sm text-danger">{create.error instanceof ApiError ? create.error.message : "Could not create the copy."}</p>}
          </div>
          <Button type="submit" size="lg" className="shrink-0" disabled={changeCount === 0 || create.isPending}>
            {create.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Creating copy...</> : <>Create tailored copy <ArrowRight className="h-4 w-4" /></>}
          </Button>
        </form>
      )}
    </div>
  );
}

export function ResumeTailorPage() {
  usePageTitle("Tailor a copy");
  const { analysisId = "" } = useParams();
  // Suggestions can call the AI, so fetch once per visit rather than on every focus.
  const suggestions = useQuery({
    queryKey: ["tailor-suggestions", analysisId],
    queryFn: () => api.getTailorSuggestions(analysisId),
    enabled: Boolean(analysisId),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    retry: false
  });
  const jobTitle = suggestions.data?.base.jobTitle;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link to={`/app/analyses/${analysisId}`} className="-ml-2 inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to the report
      </Link>
      <div className="max-w-2xl">
        <p className="eyebrow">Tailor</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{jobTitle ? `Tailor a copy for ${jobTitle}` : "Tailor a copy for this job"}</h1>
        <p className="mt-3 text-muted-foreground">Choose which of the job's missing keywords to add. dawn makes a new copy of your resume with only those changes.</p>
      </div>

      {suggestions.isLoading ? (
        <Card><CardContent className="flex flex-col items-center justify-center py-20 text-center"><Loader2 className="h-8 w-8 animate-spin text-brand" aria-hidden="true" /><p className="mt-4 font-medium">Finding what to add...</p></CardContent></Card>
      ) : suggestions.isError || !suggestions.data ? (
        <Card className="border-danger-border bg-danger-soft"><CardContent className="py-12 text-center"><AlertTriangle className="mx-auto h-8 w-8 text-danger" aria-hidden="true" /><p className="mt-3 font-medium text-danger">dawn could not prepare suggestions</p><p className="mt-1 text-sm text-danger/80">{suggestions.error instanceof ApiError ? suggestions.error.message : "Please try again."}</p><div className="mt-5 flex justify-center gap-3"><Button variant="outline" onClick={() => void suggestions.refetch()}>Try again</Button><Link to={`/app/analyses/${analysisId}`} className={buttonVariants({ variant: "outline" })}>Back to the report</Link></div></CardContent></Card>
      ) : (
        <TailorForm data={suggestions.data} />
      )}
    </div>
  );
}
