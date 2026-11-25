import { useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, ArrowRight, FileText, Info, Loader2, Sparkles } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { usePageTitle } from "@/lib/use-page-title";
import { cn } from "@/lib/utils";
import { DEFAULT_BUILDER_LAYOUT, type BuilderArrivalState, type BuilderContent, type BuilderImportPreview } from "@/lib/types";
import { galleryTemplates, getTemplateDef, type TemplateKey } from "@/lib/template-registry";
import { layoutForTemplate, TemplateThumbnail } from "@/components/template-gallery";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type ListSection = "experience" | "education" | "skills" | "projects" | "certifications" | "awards" | "languages";

/** Builds the content to save, leaving out the sections and entries the user unticked. */
function selectedContent(draft: BuilderContent, excluded: Set<string>): BuilderContent {
  const keep = <T extends { id: string }>(section: ListSection, entries: T[]) =>
    excluded.has(section) ? [] : entries.filter((entry) => !excluded.has(`${section}:${entry.id}`));
  return {
    ...draft,
    summary: excluded.has("summary") ? "" : draft.summary,
    experience: keep("experience", draft.experience),
    education: keep("education", draft.education),
    skills: keep("skills", draft.skills),
    projects: keep("projects", draft.projects),
    certifications: keep("certifications", draft.certifications),
    awards: keep("awards", draft.awards),
    languages: keep("languages", draft.languages)
  };
}

function joinParts(parts: Array<string | undefined | false>, separator = " · ") {
  return parts.filter(Boolean).join(separator);
}

function dateRange(start?: string, end?: string, current?: boolean) {
  return joinParts([start, current ? "Present" : end], " – ");
}

function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return <input type="checkbox" checked={checked} onChange={onChange} aria-label={label} className="mt-1 h-4 w-4 shrink-0 accent-[hsl(var(--brand))]" />;
}

function SectionCard({ title, description, included, onToggle, children }: {
  title: string;
  description?: string;
  included: boolean;
  onToggle?: () => void;
  children: ReactNode;
}) {
  return (
    <Card className={cn(!included && "opacity-60")}>
      <CardHeader className="pb-3">
        <div className="flex items-start gap-3">
          {onToggle && <Checkbox checked={included} onChange={onToggle} label={`Include ${title}`} />}
          <div className="min-w-0">
            <CardTitle className="text-base">{title}</CardTitle>
            {description && <CardDescription className="mt-1">{description}</CardDescription>}
          </div>
        </div>
      </CardHeader>
      {included && <CardContent className="space-y-3 pt-0">{children}</CardContent>}
    </Card>
  );
}

function EntryRow({ checked, onToggle, label, children }: { checked: boolean; onToggle: () => void; label: string; children: ReactNode }) {
  return (
    <div className={cn("flex items-start gap-3 rounded-xl border bg-surface-muted p-3 text-sm", !checked && "opacity-60")}>
      <Checkbox checked={checked} onChange={onToggle} label={label} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function SourceBadge({ data }: { data: BuilderImportPreview }) {
  if (data.source === "provider" && data.aiSections.length) {
    return <Badge className="w-fit border-brand-border bg-accent px-3 py-1 text-accent-foreground"><Sparkles className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" /> Sorted with AI, using only text from your file</Badge>;
  }
  return <Badge className="w-fit border-border bg-surface-muted px-3 py-1 text-muted-foreground"><FileText className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" /> Read with dawn's rules</Badge>;
}

function ImportReview({ data, sourceText }: { data: BuilderImportPreview; sourceText?: string }) {
  const navigate = useNavigate();
  const draft = data.draft;
  const [excluded, setExcluded] = useState<Set<string>>(() => new Set());
  const [name, setName] = useState(`${data.sourceResume.name} (imported)`.slice(0, 120));
  const templates = galleryTemplates();
  const [templateKey, setTemplateKey] = useState<TemplateKey>(DEFAULT_BUILDER_LAYOUT.templateKey);
  const template = getTemplateDef(templateKey);
  const content = useMemo(() => selectedContent(draft, excluded), [draft, excluded]);
  const layout = { ...layoutForTemplate(DEFAULT_BUILDER_LAYOUT, template), atsSafe: template.atsSafe };

  const toggle = (key: string) => setExcluded((current) => {
    const next = new Set(current);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });
  const isIncluded = (key: string) => !excluded.has(key);

  const create = useMutation({
    mutationFn: () => api.createBuilderResume({
      name: name.trim() || `${data.sourceResume.name} (imported)`,
      content,
      layout: { templateKey: layout.templateKey, typographyKey: layout.typographyKey, accentColor: layout.accentColor, atsSafe: layout.atsSafe },
      importedFromResumeId: data.sourceResume.id
    }),
    onSuccess: (resume) => {
      const state: BuilderArrivalState = {
        notice: `Imported from ${data.sourceResume.name}. dawn copied what it could read from your file. Check each section before you export.`
      };
      navigate(`/app/resumes/${resume.id}/build/heading`, { state });
    }
  });

  const contact = draft.contact;
  const foundSomething = Boolean(contact.name || draft.summary || draft.experience.length || draft.education.length || draft.skills.length);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3">
        <SourceBadge data={data} />
        {data.notice && <p className="flex items-start gap-2 rounded-xl border border-warning-border bg-warning-soft p-3 text-sm text-warning"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{data.notice}</p>}
        {data.warnings.length > 0 && (
          <ul className="space-y-1.5 rounded-xl border border-warning-border bg-warning-soft p-3 text-sm text-warning" aria-label="Things to check">
            {data.warnings.map((warning) => <li key={warning} className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{warning}</li>)}
          </ul>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        {/* On phones the sections to check come first; the original file follows. */}
        <Card className="order-2 h-fit lg:order-1 lg:sticky lg:top-6">
          <CardHeader><CardTitle className="text-base">Your file</CardTitle><CardDescription>The text dawn read from {data.sourceResume.name}. This file is not changed.</CardDescription></CardHeader>
          <CardContent>
            <pre className="max-h-[70vh] overflow-auto whitespace-pre-wrap rounded-xl bg-surface-muted p-4 font-sans text-xs leading-6 text-muted-foreground">{sourceText?.replace(/\n{2,}/g, "\n") ?? "Loading your file..."}</pre>
          </CardContent>
        </Card>

        <div className="order-1 min-w-0 space-y-4 lg:order-2">
          {!foundSomething && (
            <Card><CardContent className="flex items-start gap-3 p-5 text-sm"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" /><p>dawn could not read many sections from this file. You can still create the resume and fill it in step by step, copying from your file on the left.</p></CardContent></Card>
          )}

          <SectionCard title="Heading" description="Your name and contact details. You can change these in the Heading step." included>
            <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
              {([["Name", contact.name], ["Headline", contact.headline], ["Email", contact.email], ["Phone", contact.phone], ["Location", contact.location]] as const).map(([label, value]) => (
                <div key={label} className="contents"><dt className="text-muted-foreground">{label}</dt><dd className={cn("min-w-0 break-words", !value && "text-muted-foreground")}>{value || "Not found"}</dd></div>
              ))}
              {contact.links?.map((link) => <div key={link.url} className="contents"><dt className="text-muted-foreground">{link.label}</dt><dd className="min-w-0 break-all">{link.url}</dd></div>)}
            </dl>
          </SectionCard>

          {draft.summary && (
            <SectionCard title="Summary" included={isIncluded("summary")} onToggle={() => toggle("summary")}>
              <p className="text-sm leading-6">{draft.summary}</p>
            </SectionCard>
          )}

          {draft.experience.length > 0 && (
            <SectionCard title={`Experience (${draft.experience.length})`} included={isIncluded("experience")} onToggle={() => toggle("experience")}>
              {draft.experience.map((entry) => (
                <EntryRow key={entry.id} checked={isIncluded(`experience:${entry.id}`)} onToggle={() => toggle(`experience:${entry.id}`)} label={`Include ${entry.title || entry.employer || "this job"}`}>
                  <p className="font-medium">{joinParts([entry.title || "Untitled role", entry.employer], " at ")}</p>
                  <p className="text-xs text-muted-foreground">{joinParts([dateRange(entry.startDate, entry.endDate, entry.current) || "No dates found", entry.location])}</p>
                  {entry.bullets && entry.bullets.length > 0 && (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-xs font-medium text-subtle">{entry.bullets.length} bullet{entry.bullets.length === 1 ? "" : "s"}</summary>
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5 text-muted-foreground">{entry.bullets.map((bullet, index) => <li key={index}>{bullet}</li>)}</ul>
                    </details>
                  )}
                </EntryRow>
              ))}
            </SectionCard>
          )}

          {draft.education.length > 0 && (
            <SectionCard title={`Education (${draft.education.length})`} included={isIncluded("education")} onToggle={() => toggle("education")}>
              {draft.education.map((entry) => (
                <EntryRow key={entry.id} checked={isIncluded(`education:${entry.id}`)} onToggle={() => toggle(`education:${entry.id}`)} label={`Include ${entry.degree || entry.institution || "this entry"}`}>
                  <p className="font-medium">{joinParts([entry.degree, entry.fieldOfStudy], " in ") || entry.institution}</p>
                  <p className="text-xs text-muted-foreground">{joinParts([entry.degree || entry.fieldOfStudy ? entry.institution : undefined, dateRange(entry.startDate, entry.endDate, entry.inProgress), entry.location])}</p>
                  {entry.details && <p className="mt-1 text-xs text-muted-foreground">{entry.details}</p>}
                </EntryRow>
              ))}
            </SectionCard>
          )}

          {draft.skills.length > 0 && (
            <SectionCard title="Skills" included={isIncluded("skills")} onToggle={() => toggle("skills")}>
              {draft.skills.map((group) => (
                <EntryRow key={group.id} checked={isIncluded(`skills:${group.id}`)} onToggle={() => toggle(`skills:${group.id}`)} label={`Include ${group.category}`}>
                  <p className="mb-2 font-medium">{group.category}</p>
                  <ul className="flex flex-wrap gap-1.5">{group.items.map((item) => <li key={item}><Badge className="border-border bg-card text-foreground">{item}</Badge></li>)}</ul>
                </EntryRow>
              ))}
            </SectionCard>
          )}

          {draft.projects.length > 0 && (
            <SectionCard title={`Projects (${draft.projects.length})`} included={isIncluded("projects")} onToggle={() => toggle("projects")}>
              {draft.projects.map((entry) => (
                <EntryRow key={entry.id} checked={isIncluded(`projects:${entry.id}`)} onToggle={() => toggle(`projects:${entry.id}`)} label={`Include ${entry.name}`}>
                  <p className="font-medium">{joinParts([entry.name, entry.role])}</p>
                  {entry.bullets.length > 0 && <p className="text-xs text-muted-foreground">{entry.bullets.length} bullet{entry.bullets.length === 1 ? "" : "s"}</p>}
                </EntryRow>
              ))}
            </SectionCard>
          )}

          {draft.certifications.length > 0 && (
            <SectionCard title="Certifications" included={isIncluded("certifications")} onToggle={() => toggle("certifications")}>
              {draft.certifications.map((entry) => (
                <EntryRow key={entry.id} checked={isIncluded(`certifications:${entry.id}`)} onToggle={() => toggle(`certifications:${entry.id}`)} label={`Include ${entry.name}`}>
                  <p className="font-medium">{entry.name}</p>
                  <p className="text-xs text-muted-foreground">{joinParts([entry.issuer, entry.issueDate])}</p>
                </EntryRow>
              ))}
            </SectionCard>
          )}

          {draft.awards.length > 0 && (
            <SectionCard title="Awards" included={isIncluded("awards")} onToggle={() => toggle("awards")}>
              {draft.awards.map((entry) => (
                <EntryRow key={entry.id} checked={isIncluded(`awards:${entry.id}`)} onToggle={() => toggle(`awards:${entry.id}`)} label={`Include ${entry.title}`}>
                  <p className="font-medium">{entry.title}</p>
                  <p className="text-xs text-muted-foreground">{joinParts([entry.issuer, entry.date])}</p>
                </EntryRow>
              ))}
            </SectionCard>
          )}

          {draft.languages.length > 0 && (
            <SectionCard title="Languages" included={isIncluded("languages")} onToggle={() => toggle("languages")}>
              {draft.languages.map((entry) => (
                <EntryRow key={entry.id} checked={isIncluded(`languages:${entry.id}`)} onToggle={() => toggle(`languages:${entry.id}`)} label={`Include ${entry.language}`}>
                  <p><span className="font-medium">{entry.language}</span> <span className="text-xs capitalize text-muted-foreground">· {entry.proficiency}</span></p>
                </EntryRow>
              ))}
            </SectionCard>
          )}

          {data.unplaced.length > 0 && (
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">Not placed</CardTitle><CardDescription className="mt-1">dawn could not tell where these lines belong, so they are not added. Copy anything you need into the Builder.</CardDescription></CardHeader>
              <CardContent className="pt-0"><ul className="space-y-1.5 text-sm text-muted-foreground">{data.unplaced.map((line, index) => <li key={index} className="rounded-lg bg-surface-muted px-3 py-2">{line}</li>)}</ul></CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Design</CardTitle><CardDescription className="mt-1">Pick a starting template. You can switch at any time in the Builder.</CardDescription></CardHeader>
            <CardContent className="grid gap-4 pt-0 sm:grid-cols-[1fr_160px] sm:items-start">
              <div className="space-y-2">
                <Label htmlFor="import-template">Template</Label>
                <select id="import-template" className="flex h-11 w-full rounded-xl border border-input bg-field px-3 text-sm outline-none focus:ring-2 focus:ring-ring" value={templateKey} onChange={(event) => setTemplateKey(event.target.value as TemplateKey)}>
                  {templates.map((option) => <option key={option.key} value={option.key}>{option.name}{option.atsSafe ? " (ATS-safe)" : ""}</option>)}
                </select>
                {!template.atsSafe && <p className="text-xs text-warning">Two-column layout. Check ATS compatibility before you apply.</p>}
              </div>
              <div className="mx-auto w-40 sm:mx-0" aria-hidden="true"><TemplateThumbnail content={content} layout={layout} /></div>
            </CardContent>
          </Card>
        </div>
      </div>

      <form
        className="sticky bottom-4 z-20 flex flex-col gap-3 rounded-2xl border border-border bg-card/95 p-3 shadow-xl shadow-slate-900/10 backdrop-blur sm:flex-row sm:items-end sm:gap-4 sm:p-5"
        onSubmit={(event) => { event.preventDefault(); create.mutate(); }}
      >
        <div className="min-w-0 flex-1 space-y-1.5">
          <Label htmlFor="import-name">Resume name <span className="font-normal text-muted-foreground">(only you see this)</span></Label>
          <Input id="import-name" value={name} maxLength={120} onChange={(event) => setName(event.target.value)} autoComplete="off" />
          {create.error && <p className="text-sm text-danger">{create.error instanceof ApiError ? create.error.message : "Could not create the resume."}</p>}
        </div>
        <Button type="submit" size="lg" className="shrink-0" disabled={create.isPending}>
          {create.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Creating resume...</> : <>Create Builder resume <ArrowRight className="h-4 w-4" /></>}
        </Button>
      </form>
    </div>
  );
}

export function ResumeImportPage() {
  usePageTitle("Import into Builder");
  const { sourceResumeId = "" } = useParams();
  // Reading can call the AI, so read once per visit rather than on every focus or remount.
  const preview = useQuery({
    queryKey: ["builder-import", sourceResumeId],
    queryFn: () => api.previewBuilderImport(sourceResumeId),
    enabled: Boolean(sourceResumeId),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    retry: false
  });
  const source = useQuery({
    queryKey: ["resume-preview", sourceResumeId],
    queryFn: () => api.getResumePreview(sourceResumeId),
    enabled: Boolean(sourceResumeId)
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Link to="/app/resumes/new" className="-ml-2 inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to templates
      </Link>
      <div className="max-w-2xl">
        <p className="eyebrow">Resume Builder</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Check what dawn read from your resume</h1>
        <p className="mt-3 text-muted-foreground">Untick anything you don't want to bring over, then create the resume. You can edit every detail in the Builder next, and your uploaded file stays unchanged.</p>
      </div>

      {preview.isLoading ? (
        <Card><CardContent className="flex flex-col items-center justify-center py-20 text-center"><Loader2 className="h-8 w-8 animate-spin text-brand" aria-hidden="true" /><p className="mt-4 font-medium">Reading your resume...</p><p className="mt-1 text-sm text-muted-foreground">This usually takes a few seconds.</p></CardContent></Card>
      ) : preview.isError || !preview.data ? (
        <Card className="border-danger-border bg-danger-soft"><CardContent className="py-12 text-center"><AlertTriangle className="mx-auto h-8 w-8 text-danger" aria-hidden="true" /><p className="mt-3 font-medium text-danger">dawn could not read this resume</p><p className="mt-1 text-sm text-danger/80">{preview.error instanceof ApiError ? preview.error.message : "Please try again."}</p><div className="mt-5 flex justify-center gap-3"><Button variant="outline" onClick={() => void preview.refetch()}>Try again</Button><Link to="/app/resumes/new" className={buttonVariants({ variant: "outline" })}>Start from a template</Link></div></CardContent></Card>
      ) : (
        <ImportReview data={preview.data} sourceText={source.data?.preview.text} />
      )}
    </div>
  );
}
