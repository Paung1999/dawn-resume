import { useRef, useState, type ChangeEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, FileUp, Loader2 } from "lucide-react";
import { usePageTitle } from "@/lib/use-page-title";
import {
  accentOptions, filterTemplates, layoutForTemplate, TemplateBadges, TemplateFilterChips, TemplateThumbnail, thumbnailContentFor, type TemplateFilter
} from "@/components/template-gallery";
import { FormError } from "@/components/form-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SELECT } from "@/components/builder-stage-layout";
import { BackLink, PAGE_TITLE, SECTION_TITLE } from "@/components/page-layout";
import { api, ApiError } from "@/lib/api";
import { galleryTemplates, getTemplateDef, type TemplateDefinition, type TemplateKey } from "@/lib/template-registry";
import { DEFAULT_BUILDER_LAYOUT, type BuilderLayout } from "@/lib/types";
import { useMediaQuery } from "@/lib/use-media-query";
import { cn } from "@/lib/utils";

type AccentKey = BuilderLayout["accentColor"];

function ColorChoice({ template, accent, onChange }: { template: TemplateDefinition; accent: AccentKey; onChange: (accent: AccentKey) => void }) {
  return (
    <div className="-ml-1.5 flex flex-wrap" role="group" aria-label={`${template.name} color`}>
      {accentOptions.map((option) => (
        <button
          key={option.key}
          type="button"
          title={option.name}
          aria-label={`${template.name} in ${option.name}`}
          aria-pressed={accent === option.key}
          onClick={() => onChange(option.key)}
          className={cn("h-11 w-11 rounded-full border-2 p-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", accent === option.key ? "border-foreground" : "border-transparent")}
        >
          <span className={cn("block h-full w-full rounded-full", option.swatch)} />
        </button>
      ))}
    </div>
  );
}

const TWO_COLUMN_WARNING = "Two-column layout. Check ATS compatibility before you apply.";

/** Small on phones, where two fit beside each other: the picture, the name and its badges. */
function TemplateCard({ template, selected, accent, onSelect, onAccentChange }: {
  template: TemplateDefinition;
  selected: boolean;
  accent: AccentKey;
  onSelect: () => void;
  /** Left out on phones, where the bar at the bottom has the colors of the chosen template. */
  onAccentChange?: (accent: AccentKey) => void;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col border bg-card p-2 transition-colors sm:p-3", selected ? "border-brand bg-accent ring-1 ring-brand" : "border-border hover:border-foreground")}>
      <button type="button" aria-pressed={selected} aria-label={`Choose the ${template.name} template`} onClick={onSelect} className="min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <TemplateThumbnail content={thumbnailContentFor(undefined, template)} layout={{ ...layoutForTemplate(DEFAULT_BUILDER_LAYOUT, template), accentColor: accent }} />
        <span className="mt-2 flex flex-col items-start gap-1 sm:mt-3 sm:flex-row sm:justify-between sm:gap-2">
          <span className="font-semibold text-foreground">{template.name}</span>
          <TemplateBadges template={template} />
        </span>
        {template.description && <span className="mt-1 hidden text-sm text-muted-foreground sm:block">{template.description}</span>}
        {!template.atsSafe && <span className="mt-1 hidden text-sm text-warning sm:block">{TWO_COLUMN_WARNING}</span>}
      </button>
      {onAccentChange && <div className="mt-auto pt-2"><ColorChoice template={template} accent={accent} onChange={onAccentChange} /></div>}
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
    <section aria-labelledby="import-existing-heading" className="mt-8 flex flex-col gap-4 bg-secondary p-5 lg:flex-row lg:items-center">
      <div className="min-w-0 flex-1">
        <h2 id="import-existing-heading" className={SECTION_TITLE}>Already have a resume?</h2>
        <p className="mt-1 text-muted-foreground">Upload it and dawn fills in the Builder for you to check. Your file stays unchanged.</p>
        <FormError plain id="import-upload-error" className="mt-1">{upload.error && (upload.error instanceof ApiError ? upload.error.message : "The upload failed. Please try again.")}</FormError>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input ref={fileInputRef} className="hidden" type="file" accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" onChange={handleFile} />
        <Button type="button" variant="outline" aria-describedby={upload.error ? "import-upload-error" : undefined} disabled={upload.isPending} onClick={() => fileInputRef.current?.click()}>
          {upload.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Reading file...</> : <><FileUp className="h-4 w-4" /> Upload PDF, DOCX, or TXT</>}
        </Button>
        {uploads.length > 0 && (
          <div className="flex items-center gap-2">
            <label htmlFor="import-existing-upload" className="sr-only">Use an earlier upload</label>
            <select id="import-existing-upload" className={cn(SELECT, "min-w-0 flex-1 sm:w-48")} value={selectedUpload} onChange={(event) => setSelectedUpload(event.target.value)}>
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
  const onPhone = useMediaQuery("(max-width: 639px)");
  const [filter, setFilter] = useState<TemplateFilter>("all");
  const [selectedKey, setSelectedKey] = useState<TemplateKey>(templates[0]!.key as TemplateKey);
  const [accents, setAccents] = useState<Partial<Record<string, AccentKey>>>({});
  const [name, setName] = useState("");
  const selected = getTemplateDef(selectedKey);
  const accentFor = (key: string) => accents[key] ?? DEFAULT_BUILDER_LAYOUT.accentColor;
  const selectedAccent = accentOptions.find((option) => option.key === accentFor(selected.key));
  const visibleTemplates = filterTemplates(templates, filter);
  const chooseAccent = (key: string, accent: AccentKey) => {
    setAccents((current) => ({ ...current, [key]: accent }));
    setSelectedKey(key as TemplateKey);
  };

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
      <BackLink to="/app">Overview</BackLink>
      <div className="mt-6 max-w-[60ch]">
        <h1 className={PAGE_TITLE}>Choose a template</h1>
        <p className="mt-2.5 text-lg text-muted-foreground">Pick a look and a color, then dawn will guide you through your details. You can switch templates at any time and your content carries over.</p>
        <p className="mt-2 text-muted-foreground">Not sure what to write? <Link to="/app/examples" className="inline-block rounded py-1 font-semibold text-brand underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">See examples</Link></p>
      </div>

      <ImportExistingResume />

      <div className="mt-8">
        <TemplateFilterChips value={filter} onChange={setFilter} />
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
        {visibleTemplates.map((template) => (
          <TemplateCard
            key={template.key}
            template={template}
            selected={template.key === selected.key}
            accent={accentFor(template.key)}
            onSelect={() => setSelectedKey(template.key as TemplateKey)}
            onAccentChange={onPhone ? undefined : (accent) => chooseAccent(template.key, accent)}
          />
        ))}
      </div>

      <form
        className="sticky bottom-4 z-20 mb-6 mt-8 flex flex-col gap-2 rounded-panel border bg-card p-3 sm:flex-row sm:items-end sm:gap-4 sm:p-5"
        onSubmit={(event) => { event.preventDefault(); create.mutate(); }}
      >
        <div className="min-w-0 flex-1">
          {/* On phones the button has the name, and the colors below show the choice. */}
          <p className="hidden text-sm text-muted-foreground sm:block">Selected</p>
          <p className="mt-1 truncate text-base max-sm:sr-only font-semibold text-foreground" aria-live="polite">{selected.name}{selectedAccent ? ` · ${selectedAccent.name}` : ""}</p>
          {onPhone && !selected.atsSafe && <p className="mb-1 text-sm text-warning">{TWO_COLUMN_WARNING}</p>}
          {onPhone && (
            <div className="flex items-center justify-between gap-2">
              <ColorChoice template={selected} accent={accentFor(selected.key)} onChange={(accent) => chooseAccent(selected.key, accent)} />
              <span className="hidden text-sm text-muted-foreground min-[360px]:block" aria-hidden="true">{selectedAccent?.name}</span>
            </div>
          )}
          <FormError plain className="mt-1">{create.error && (create.error instanceof ApiError ? create.error.message : "Could not start the builder.")}</FormError>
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
