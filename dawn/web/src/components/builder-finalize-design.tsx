import { useCallback, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { ArrowDown, ArrowUp, GripVertical, Plus } from "lucide-react";
import { buildBuilderPreviewSections } from "@/components/builder-resume-paper";
import { CheckField, Field, SELECT, TextButton } from "@/components/builder-stage-layout";
import { BuilderTemplateDialog } from "@/components/builder-template-dialog";
import { densityFontSizes, useHasResumePhoto } from "@/components/resume-primitives";
import { accentOptions, layoutForTemplate, TemplateThumbnail, thumbnailContentFor } from "@/components/template-gallery";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { galleryTemplates, getTemplateDef, type TemplateKey } from "@/lib/template-registry";
import { FONTS, fontGroups, type FontDef } from "@/lib/font-registry";
import { inWords } from "@/lib/number-words";
import type { BuilderContent, BuilderLayout } from "@/lib/types";
import { DEFAULT_PAGE_MARGIN } from "@/lib/types";
import { cn } from "@/lib/utils";

const sectionTitles: Record<string, string> = {
  summary: "Summary",
  experience: "Experience",
  education: "Education",
  skills: "Skills",
  projects: "Projects",
  certifications: "Certifications",
  awards: "Awards",
  languages: "Languages"
};

const densityOptions: Array<{ key: BuilderLayout["densityKey"]; name: string }> = [
  { key: "compact", name: "Small" },
  { key: "comfortable", name: "Normal" },
  { key: "airy", name: "Large" }
];

/** Offered beside the current template, without opening the gallery. */
const SUGGESTED_TEMPLATES: TemplateKey[] = ["executive", "timeline", "studio"];

type SpacingField = "sectionSpacing" | "paragraphSpacing" | "lineSpacing";

const spacingControls: Record<SpacingField, { label: string; min: number; max: number; step: number; defaultValue: number }> = {
  sectionSpacing: { label: "Section spacing", min: 8, max: 28, step: 1, defaultValue: 16 },
  paragraphSpacing: { label: "Paragraph spacing", min: 0, max: 10, step: 0.5, defaultValue: 4 },
  lineSpacing: { label: "Line spacing", min: 1.1, max: 1.8, step: 0.05, defaultValue: 1.35 }
};

function formatSpacingValue(key: SpacingField, value: number) {
  const formatted = Number(value.toFixed(2)).toString();
  return key === "lineSpacing" ? formatted : `${formatted} pt`;
}

/** Point size to one decimal, without a trailing ".0". */
function formatPoints(value: number) {
  return `${Number(value.toFixed(1))} pt`;
}

/** A slider with its value, and Reset once it differs from the default. */
function RangeField({ id, label, min, max, step, value, defaultValue, format, onPreview, onCommit }: { id: string; label: string; min: number; max: number; step: number; value: number; defaultValue: number; format: (value: number) => string; onPreview: (value: number) => void; onCommit: (value: number) => void }) {
  return (
    <div>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <span className="text-[0.9375rem] font-semibold">{label}</span>
        <span className="flex items-center gap-3 whitespace-nowrap tabular-nums text-muted-foreground">{value !== defaultValue && <TextButton className="font-normal" aria-label={`Reset ${label.toLowerCase()}`} onClick={() => onCommit(defaultValue)}>Reset</TextButton>}{format(value)}</span>
      </div>
      <Slider id={id} className="h-8" min={min} max={max} step={step} value={[value]} onValueChange={([next]) => onPreview(next ?? value)} onValueCommit={([next]) => onCommit(next ?? value)} aria-label={label} aria-valuetext={format(value)} />
    </div>
  );
}

function More({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group border-b border-border first:border-t">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">{title}<Plus className="h-[1.125rem] w-[1.125rem] group-open:rotate-45" aria-hidden="true" /></summary>
      <div className="pb-5">{children}</div>
    </details>
  );
}

type BuilderFinalizeDesignProps = {
  content: BuilderContent;
  layout: BuilderLayout;
  setLayout: (layout: BuilderLayout) => void;
  liveLayout: BuilderLayout | null;
  setLiveLayout: Dispatch<SetStateAction<BuilderLayout | null>>;
};

export function BuilderFinalizeDesign({ content, layout, setLayout, liveLayout, setLiveLayout }: BuilderFinalizeDesignProps) {
  const [draggedSection, setDraggedSection] = useState<string | null>(null);
  const [dragOverSection, setDragOverSection] = useState<string | null>(null);
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const closeTemplateDialog = useCallback(() => setTemplateDialogOpen(false), []);
  const updateLayout = <K extends keyof BuilderLayout>(key: K, value: BuilderLayout[K]) => { setLiveLayout(null); setLayout({ ...layout, [key]: value }); };
  const previewSpacing = (key: SpacingField, value: number) => setLiveLayout((current) => ({ ...(current ?? layout), [key]: value }));
  const commitSpacing = (key: SpacingField, value: number) => { setLiveLayout(null); setLayout({ ...(liveLayout ?? layout), [key]: value }); };
  const shown = liveLayout ?? layout;
  const pageMargin = (liveLayout ?? layout).pageMargin ?? DEFAULT_PAGE_MARGIN;
  const previewPageMargin = (axis: "vertical" | "horizontal", value: number) => {
    const base = (liveLayout ?? layout).pageMargin ?? DEFAULT_PAGE_MARGIN;
    setLiveLayout({
      ...(liveLayout ?? layout),
      pageMargin: axis === "vertical"
        ? { ...base, top: value, bottom: value }
        : { ...base, left: value, right: value }
    });
  };
  const commitPageMargin = (axis: "vertical" | "horizontal", value: number) => {
    const base = (liveLayout ?? layout).pageMargin ?? DEFAULT_PAGE_MARGIN;
    setLiveLayout(null);
    setLayout({
      ...(liveLayout ?? layout),
      pageMargin: axis === "vertical"
        ? { ...base, top: value, bottom: value }
        : { ...base, left: value, right: value }
    });
  };
  const visibleSectionKeys = buildBuilderPreviewSections(content, layout.sectionOrder).map((section) => section.key);
  const sectionLabel = (key: string) => key.startsWith("custom:")
    ? content.customSections.find((section) => `custom:${section.id}` === key)?.title || "Custom section"
    : sectionTitles[key] ?? key;
  const replaceVisibleSectionOrder = (visibleOrder: string[]) => {
    const savedOrder = layout.sectionOrder.filter((key) => key !== "customSections");
    for (const key of visibleSectionKeys) if (key.startsWith("custom:") && !savedOrder.includes(key)) savedOrder.push(key);
    const visible = new Set(visibleSectionKeys);
    let index = 0;
    return savedOrder.map((key) => visible.has(key) ? visibleOrder[index++] ?? key : key);
  };
  const moveSection = (key: string, direction: -1 | 1) => {
    const index = visibleSectionKeys.indexOf(key);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= visibleSectionKeys.length) return;
    const nextVisible = [...visibleSectionKeys];
    [nextVisible[index], nextVisible[target]] = [nextVisible[target]!, nextVisible[index]!];
    setLiveLayout(null);
    setLayout({ ...layout, sectionOrder: replaceVisibleSectionOrder(nextVisible) });
  };
  const reorderSection = (fromKey: string, toKey: string) => {
    if (fromKey === toKey) return;
    const next = [...visibleSectionKeys];
    const fromIndex = next.indexOf(fromKey);
    const toIndex = next.indexOf(toKey);
    if (fromIndex < 0 || toIndex < 0) return;
    next.splice(fromIndex, 1);
    next.splice(toIndex, 0, fromKey);
    setLiveLayout(null);
    setLayout({ ...layout, sectionOrder: replaceVisibleSectionOrder(next) });
  };
  const currentTemplate = getTemplateDef(layout.templateKey);
  // Three to choose from, in a fixed order, so choosing one doesn't move the others. One picked in the gallery takes the first place.
  const [offered] = useState(() => [currentTemplate.key, ...SUGGESTED_TEMPLATES.filter((key) => key !== currentTemplate.key)].slice(0, 3));
  const choices = offered.includes(currentTemplate.key) ? offered : [currentTemplate.key, ...offered.slice(1)];
  const hasPhoto = useHasResumePhoto();
  const selectTemplate = (templateKey: TemplateKey) => {
    const template = getTemplateDef(templateKey);
    setLiveLayout(null);
    setLayout({ ...layoutForTemplate(layout, template), atsSafe: template.atsSafe });
  };

  const spacing = (field: SpacingField) => {
    const { label, min, max, step, defaultValue } = spacingControls[field];
    return <RangeField id={`final-${field}`} label={label} min={min} max={max} step={step} defaultValue={defaultValue} value={shown[field]} format={(value) => formatSpacingValue(field, value)} onPreview={(value) => previewSpacing(field, value)} onCommit={(value) => commitSpacing(field, value)} />;
  };
  const margin = (axis: "vertical" | "horizontal") => {
    const side = axis === "vertical" ? "top" : "left";
    return <RangeField id={`final-page-margin-${axis}`} label={axis === "vertical" ? "Top and bottom margins" : "Side margins"} min={10} max={30} step={1} defaultValue={DEFAULT_PAGE_MARGIN[side]} value={pageMargin[side]} format={(value) => `${value} mm`} onPreview={(value) => previewPageMargin(axis, value)} onCommit={(value) => commitPageMargin(axis, value)} />;
  };

  return (
    <section aria-labelledby="design-heading" className="space-y-[1.375rem]">
      <h2 id="design-heading" className="text-[1.375rem] font-semibold leading-tight">Design</h2>
      <div>
        <p id="final-template-label" className="mb-2 text-[0.9375rem] font-semibold">Template</p>
        <div role="group" aria-labelledby="final-template-label" className="grid grid-cols-3 gap-3.5">
          {choices.map((key) => {
            const template = getTemplateDef(key);
            const selected = key === currentTemplate.key;
            return (
              <button key={key} type="button" aria-label={template.name} title={template.name} aria-pressed={selected} onClick={() => selectTemplate(key as TemplateKey)} className="min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">
                <span className={cn("block ring-offset-[3px] ring-offset-background", selected ? "ring-[3px] ring-brand" : "hover:ring-[3px] hover:ring-border")}><TemplateThumbnail content={thumbnailContentFor(content, template)} layout={layoutForTemplate(shown, template)} /></span>
              </button>
            );
          })}
        </div>
        <p className="mt-3">{currentTemplate.name}</p>
        <TextButton onClick={() => setTemplateDialogOpen(true)}>See all {inWords(galleryTemplates().length)} templates</TextButton>
        {!currentTemplate.atsSafe && <p className="mt-2 text-sm text-warning">It has two columns, which some hiring software reads badly.</p>}
        {currentTemplate.supportsPhoto && (hasPhoto
          ? <CheckField id="final-show-photo" checked={layout.showPhoto !== false} onChange={(event) => updateLayout("showPhoto", event.target.checked)}>Show my photo</CheckField>
          : <p className="mt-2 text-sm text-muted-foreground">This template can show a photo. Add one under Heading.</p>)}
      </div>
      <div role="group" aria-labelledby="final-accent-label">
        <p id="final-accent-label" className="mb-1 text-[0.9375rem] font-semibold">Color</p>
        <div className="-ml-1.5 flex flex-wrap">
          {accentOptions.map((option) => (
            <button key={option.key} type="button" aria-label={option.name} title={option.name} aria-pressed={layout.accentColor === option.key} onClick={() => updateLayout("accentColor", option.key)} className={cn("h-11 w-11 rounded-full border-2 p-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", layout.accentColor === option.key ? "border-foreground" : "border-transparent")}>
              <span className={cn("block h-full w-full rounded-full", option.swatch)} />
            </button>
          ))}
        </div>
      </div>
      <Field id="final-typography" label="Font">
        <select id="final-typography" value={layout.typographyKey} onChange={(event) => updateLayout("typographyKey", event.target.value as BuilderLayout["typographyKey"])} className={SELECT}>
          {fontGroups.map((group) => (
            <optgroup key={group} label={group}>
              {FONTS.filter((font) => font.group === group).map((font: FontDef) => <option key={font.key} value={font.key}>{font.note ? `${font.label} (${font.note})` : font.label}</option>)}
            </optgroup>
          ))}
        </select>
      </Field>
      <div>
        <Field id="final-density" label="Text size">
          <select id="final-density" value={layout.densityKey} onChange={(event) => updateLayout("densityKey", event.target.value as BuilderLayout["densityKey"])} className={SELECT}>
            {densityOptions.map((option) => <option key={option.key} value={option.key}>{option.name} ({formatPoints(densityFontSizes[option.key] * (currentTemplate.defaults.fontScale ?? 1))})</option>)}
          </select>
        </Field>
        <CheckField checked={layout.boldBody} onChange={(event) => updateLayout("boldBody", event.target.checked)}>Bold text</CheckField>
      </div>
      {spacing("lineSpacing")}
      <div>
        <More title="Margins and spacing"><div className="space-y-2">{margin("vertical")}{margin("horizontal")}{spacing("sectionSpacing")}{spacing("paragraphSpacing")}</div></More>
        <More title="Section order">
          <p className="mb-2 text-muted-foreground">Drag a section, or use the arrows.</p>
          <div className="border-t border-border" role="list" aria-label="Resume section order">
            {visibleSectionKeys.map((key, index) => (
              <div
                key={key}
                role="listitem"
                draggable
                tabIndex={0}
                aria-label={`${sectionLabel(key)} section. Drag to reorder.`}
                onDragStart={(event) => { setDraggedSection(key); event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", key); }}
                onDragOver={(event) => { event.preventDefault(); setDragOverSection(key); }}
                onDrop={(event) => { event.preventDefault(); reorderSection(draggedSection || event.dataTransfer.getData("text/plain"), key); setDraggedSection(null); setDragOverSection(null); }}
                onDragEnd={() => { setDraggedSection(null); setDragOverSection(null); }}
                onKeyDown={(event) => { if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return; event.preventDefault(); moveSection(key, event.key === "ArrowUp" ? -1 : 1); }}
                className={cn("flex cursor-grab select-none items-center gap-1.5 border-b border-border outline-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-ring", dragOverSection === key && draggedSection !== key && "bg-accent", draggedSection === key && "opacity-50")}
              >
                <GripVertical className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate" title={sectionLabel(key)}>{sectionLabel(key)}</span>
                <div className="flex shrink-0">
                  <Button type="button" size="icon" variant="ghost" className="h-11 w-9" aria-label={`Move ${sectionLabel(key)} up`} onClick={() => moveSection(key, -1)} disabled={index === 0}><ArrowUp className="h-4 w-4" /></Button>
                  <Button type="button" size="icon" variant="ghost" className="h-11 w-9" aria-label={`Move ${sectionLabel(key)} down`} onClick={() => moveSection(key, 1)} disabled={index === visibleSectionKeys.length - 1}><ArrowDown className="h-4 w-4" /></Button>
                </div>
              </div>
            ))}
          </div>
        </More>
      </div>
      {templateDialogOpen && <BuilderTemplateDialog content={content} layout={layout} onClose={closeTemplateDialog} onSelect={selectTemplate} />}
    </section>
  );
}
