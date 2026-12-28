import { useRef, useState, type ChangeEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, FileUp, Loader2 } from "lucide-react";
import { usePageTitle } from "@/lib/use-page-title";
import {
  accentOptions, filterTemplates, layoutForTemplate, TemplateBadges, TemplateFilterChips, TemplateThumbnail, thumbnailContentFor, type TemplateFilter
} from "@/components/template-gallery";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiError } from "@/lib/api";
import { galleryTemplates, getTemplateDef, type TemplateDefinition, type TemplateKey } from "@/lib/template-registry";
import { DEFAULT_BUILDER_LAYOUT, type BuilderLayout } from "@/lib/types";
import { cn } from "@/lib/utils";

type AccentKey = BuilderLayout["accentColor"];

function TemplateCard({ template, selected, accent, onSelect, onAccentChange }: {
  template: TemplateDefinition;
  selected: boolean;
  accent: AccentKey;
  onSelect: () => void;
  onAccentChange: (accent: AccentKey) => void;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col rounded-2xl border p-3 transition", selected ? "border-ring bg-accent/70 ring-2 ring-accent" : "border-border bg-card hover:border-muted-foreground")}>
      <button type="button" aria-pressed={selected} aria-label={`Choose the ${template.name} template`} onClick={onSelect} className="min-w-0 rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <TemplateThumbnail content={thumbnailContentFor(undefined, template)} layout={{ ...layoutForTemplate(DEFAULT_BUILDER_LAYOUT, template), accentColor: accent }} />
        <span className="mt-3 flex items-start justify-between gap-2">
          <span className="text-sm font-semibold text-foreground">{template.name}</span>
          <TemplateBadges template={template} />
        </span>
        {template.description && <span className="mt-1 block text-xs leading-5 text-muted-foreground">{template.description}</span>}
        {!template.atsSafe && <span className="mt-1 block text-[11px] text-warning">Two-column layout — review ATS compatibility.</span>}
      </button>
      <div className="mt-auto flex items-center gap-2 pt-3" role="group" aria-label={`${template.name} color`}>
        {accentOptions.map((option) => (
          <button
            key={option.key}
            type="button"
            title={option.name}
            aria-label={`${template.name} in ${option.name}`}
            aria-pressed={accent === option.key}
            onClick={() => onAccentChange(option.key)}
            className={cn("h-7 w-7 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2", option.swatch, accent === option.key && "ring-2 ring-foreground ring-offset-2")}
          />
        ))}
      </div>
    </div>
  );
}

/** Lets people who already have a resume upload it (or pick an earlier upload) and import it instead of starting blank. */
function ImportExistingResume() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resumes = useQuery({ queryKey: ["resumes"], queryFn: api.listResumes });
  const uploads = resumes.data?.filter((resume) => resume.sourceType === "IMPORTED") ?? [];
  const [selectedUpload, setSelectedUpload] = useState("");
  const upload = useMutation({
    mutationFn: (file: File) => api.uploadResume(file),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["resumes"] });
      navigate(`/app/resumes/import/${encodeURIComponent(result.resume.id)}`);
    }
  });

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) upload.mutate(file);
  }

  return (
    <section aria-labelledby="import-existing-heading" className="mt-8 flex flex-col gap-4 rounded-2xl border border-brand-border bg-accent/50 p-4 sm:p-5 lg:flex-row lg:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <div className="rounded-xl bg-card p-2.5 shadow-sm"><FileUp className="h-5 w-5 text-brand" aria-hidden="true" /></div>
        <div className="min-w-0">
          <h2 id="import-existing-heading" className="font-semibold text-foreground">Already have a resume?</h2>
          <p className="mt-1 text-sm text-muted-foreground">Upload it and dawn fills in the Builder for you to check. Your file stays unchanged.</p>
          {upload.error && <p className="mt-1 text-sm text-danger">{upload.error instanceof ApiError ? upload.error.message : "The upload failed. Please try again."}</p>}
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input ref={fileInputRef} className="hidden" type="file" accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" onChange={handleFile} />
        <Button type="button" variant="outline" disabled={upload.isPending} onClick={() => fileInputRef.current?.click()}>
          {upload.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Reading file...</> : <><FileUp className="h-4 w-4" /> Upload PDF, DOCX, or TXT</>}
        </Button>
        {uploads.length > 0 && (
          <div className="flex items-center gap-2">
            <label htmlFor="import-existing-upload" className="sr-only">Use an earlier upload</label>
            <select id="import-existing-upload" className="h-10 min-w-0 flex-1 rounded-xl border border-input bg-field px-3 text-sm outline-none focus:ring-2 focus:ring-ring sm:w-48" value={selectedUpload} onChange={(event) => setSelectedUpload(event.target.value)}>
              <option value="">or use an upload...</option>
              {uploads.map((resume) => <option key={resume.id} value={resume.id}>{resume.name}</option>)}
            </select>
            <Button type="button" disabled={!selectedUpload} onClick={() => navigate(`/app/resumes/import/${encodeURIComponent(selectedUpload)}`)}>Import</Button>
          </div>
        )}
      </div>
    </section>
  );
}

export function ResumeBuilderStartPage() {
  usePageTitle("Choose a template");
  const navigate = useNavigate();
  const templates = galleryTemplates();
  const [filter, setFilter] = useState<TemplateFilter>("all");
  const [selectedKey, setSelectedKey] = useState<TemplateKey>(templates[0]!.key as TemplateKey);
  const [accents, setAccents] = useState<Partial<Record<string, AccentKey>>>({});
  const [name, setName] = useState("");
  const selected = getTemplateDef(selectedKey);
  const accentFor = (key: string) => accents[key] ?? DEFAULT_BUILDER_LAYOUT.accentColor;
  const selectedAccent = accentOptions.find((option) => option.key === accentFor(selected.key));
  const visibleTemplates = filterTemplates(templates, filter);

  const create = useMutation({
    mutationFn: () => api.createBuilderResume({
      // Name unnamed drafts after their template so several drafts don't all read "Untitled resume".
      name: name.trim() || `${selected.name} resume`,
      layout: {
        templateKey: selected.key as TemplateKey,
        accentColor: accentFor(selected.key),
        typographyKey: selected.defaultFont ?? DEFAULT_BUILDER_LAYOUT.typographyKey,
        atsSafe: selected.atsSafe
      }
    }),
    onSuccess: (resume) => navigate(`/app/resumes/${resume.id}/build/heading`)
  });

  return (
    <div className="pb-px">
      <Link to="/app" className="-ml-2 inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to overview
      </Link>
      <div className="mt-4 max-w-2xl lg:mt-6">
        <p className="eyebrow">Resume Builder</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">Choose a template to start.</h1>
        <p className="mt-4 text-base leading-7 text-muted-foreground">Pick a look and a color, then dawn will guide you through your details. You can switch templates at any time and your content carries over.</p>
        <p className="mt-2 text-base leading-7 text-muted-foreground">Not sure what to write? <Link to="/app/examples" className="inline-block rounded py-1 font-semibold text-brand underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">See examples</Link></p>
      </div>

      <ImportExistingResume />

      <div className="mt-8">
        <TemplateFilterChips value={filter} onChange={setFilter} />
      </div>

      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {visibleTemplates.map((template) => (
          <TemplateCard
            key={template.key}
            template={template}
            selected={template.key === selected.key}
            accent={accentFor(template.key)}
            onSelect={() => setSelectedKey(template.key as TemplateKey)}
            onAccentChange={(accent) => {
              setAccents((current) => ({ ...current, [template.key]: accent }));
              setSelectedKey(template.key as TemplateKey);
            }}
          />
        ))}
      </div>

      <form
        className="sticky bottom-4 z-20 mb-6 mt-8 flex items-center gap-3 rounded-panel border bg-card p-3 sm:items-end sm:gap-4 sm:p-5"
        onSubmit={(event) => { event.preventDefault(); create.mutate(); }}
      >
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-muted-foreground">Selected</p>
          <p className="mt-1 truncate text-base font-semibold text-foreground" aria-live="polite">{selected.name}{selectedAccent ? ` · ${selectedAccent.name}` : ""}</p>
          {create.error && <p className="mt-1 text-sm text-danger">{create.error instanceof ApiError ? create.error.message : "Could not start the builder."}</p>}
        </div>
        {/* Optional, and editable later in the builder header, so phones skip it to keep this bar small. */}
        <div className="hidden space-y-1.5 sm:block sm:w-72">
          <Label htmlFor="builder-name">Resume name <span className="font-normal text-muted-foreground">(only you see this)</span></Label>
          <Input id="builder-name" value={name} onChange={(event) => setName(event.target.value)} placeholder={`${selected.name} resume`} autoComplete="off" />
        </div>
        <Button type="submit" size="lg" className="shrink-0" disabled={create.isPending}>
          {create.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Creating draft...</> : <>Use {selected.name} <ArrowRight className="h-4 w-4" /></>}
        </Button>
      </form>
    </div>
  );
}
