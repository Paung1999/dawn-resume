import { memo, useLayoutEffect, useRef, useState } from "react";
import { BuilderResumePaper, buildBuilderPreviewSections } from "@/components/builder-resume-paper";
import type { TemplateCategory, TemplateDefinition, TemplateKey } from "@/lib/template-registry";
import { templateSamples } from "@/lib/template-samples";
import type { BuilderContent, BuilderLayout } from "@/lib/types";
import { cn } from "@/lib/utils";

// A faint outline keeps dark swatches (navy) visible on dark cards.
const SWATCH_OUTLINE = "border border-black/10 dark:border-white/30";

export const accentOptions: Array<{ key: BuilderLayout["accentColor"]; name: string; swatch: string }> = [
  { key: "navy", name: "Navy", swatch: `bg-slate-950 ${SWATCH_OUTLINE}` },
  { key: "teal", name: "Teal", swatch: `bg-teal-600 ${SWATCH_OUTLINE}` },
  { key: "slate", name: "Slate", swatch: `bg-slate-500 ${SWATCH_OUTLINE}` },
  { key: "burgundy", name: "Burgundy", swatch: `bg-rose-900 ${SWATCH_OUTLINE}` },
  { key: "forest", name: "Forest", swatch: `bg-emerald-800 ${SWATCH_OUTLINE}` }
];

const A4_WIDTH_PX = 794;

function isPopulated(value: string | undefined) {
  return Boolean(value?.trim());
}

export function isResumeMostlyEmpty(content: BuilderContent) {
  const contactValues = [
    content.contact.name,
    content.contact.headline,
    content.contact.country,
    content.contact.city,
    content.contact.phone,
    content.contact.email
  ].filter(isPopulated).length + (content.contact.links?.length ?? 0);
  const sections = buildBuilderPreviewSections(content, []);
  return sections.length < 2 && contactValues < 3;
}

/** The layout a template is previewed with: the user's settings, with the template's own font. */
export function layoutForTemplate(layout: BuilderLayout, template: TemplateDefinition): BuilderLayout {
  return { ...layout, templateKey: template.key as TemplateKey, typographyKey: template.defaultFont ?? layout.typographyKey };
}

/** The user's resume once it has enough content to judge a template by, otherwise the template's own sample resume. */
export function thumbnailContentFor(content: BuilderContent | undefined, template: TemplateDefinition) {
  return !content || isResumeMostlyEmpty(content) ? templateSamples[template.sample ?? "design"] : content;
}

/** First page of a template, scaled to fill the card width at A4 proportions. */
export const TemplateThumbnail = memo(function TemplateThumbnail({ content, layout }: { content: BuilderContent; layout: BuilderLayout }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.3);
  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const measure = () => { if (frame.clientWidth > 0) setScale(frame.clientWidth / A4_WIDTH_PX); };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={frameRef} aria-hidden="true" className="template-thumbnail pointer-events-none relative w-full min-w-0 overflow-hidden rounded-lg border border-border bg-white" style={{ aspectRatio: "210 / 297" }}>
      <div className="absolute left-0 top-0" style={{ width: A4_WIDTH_PX, transform: `scale(${scale})`, transformOrigin: "top left" }}>
        <BuilderResumePaper content={content} layout={layout} />
      </div>
    </div>
  );
});

export type TemplateFilter = "all" | "ats-safe" | TemplateCategory;

const templateFilters: Array<{ key: TemplateFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "ats-safe", label: "ATS-safe" },
  { key: "classic", label: "Classic" },
  { key: "modern", label: "Modern" },
  { key: "minimal", label: "Minimal" }
];

export function filterTemplates(templates: TemplateDefinition[], filter: TemplateFilter) {
  return templates.filter((template) => filter === "all" || (filter === "ats-safe" ? template.atsSafe : template.category === filter));
}

export function TemplateFilterChips({ value, onChange }: { value: TemplateFilter; onChange: (filter: TemplateFilter) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filter templates">
      {templateFilters.map((option) => (
        <button key={option.key} type="button" aria-pressed={value === option.key} onClick={() => onChange(option.key)} className={cn("rounded-full border px-3 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", value === option.key ? "border-ring bg-accent text-accent-foreground" : "border-border text-muted-foreground hover:border-muted-foreground")}>{option.label}</button>
      ))}
    </div>
  );
}
