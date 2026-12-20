import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { ArrowDown, ArrowUp, GripVertical, RotateCcw, X } from "lucide-react";
import { buildBuilderPreviewSections } from "@/components/builder-resume-paper";
import { densityFontSizes, useHasResumePhoto } from "@/components/resume-primitives";
import {
  accentOptions, filterTemplates, layoutForTemplate, TemplateBadges, TemplateFilterChips, TemplateThumbnail, thumbnailContentFor, type TemplateFilter
} from "@/components/template-gallery";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { galleryTemplates, getTemplateDef, type TemplateKey } from "@/lib/template-registry";
import { FONTS, fontGroups, type FontDef } from "@/lib/font-registry";
import type { BuilderContent, BuilderLayout } from "@/lib/types";
import { DEFAULT_PAGE_MARGIN } from "@/lib/types";
import { cn } from "@/lib/utils";

function TemplateGalleryDialog({ content, layout, onClose, onSelect }: { content: BuilderContent; layout: BuilderLayout; onClose: () => void; onSelect: (templateKey: TemplateKey) => void }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<TemplateFilter>("all");
  const templates = filterTemplates(galleryTemplates(layout.templateKey), filter);

  useEffect(() => {
    const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusInitial = window.requestAnimationFrame(() => {
      const firstFocusable = dialogRef.current?.querySelector<HTMLElement>("button, [href], [tabindex]:not([tabindex='-1'])");
      (firstFocusable ?? dialogRef.current)?.focus();
    });
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>("button, [href], [tabindex]:not([tabindex='-1'])")).filter((element) => !element.hasAttribute("disabled"));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    window.addEventListener("keydown", trapFocus);
    return () => {
      window.cancelAnimationFrame(focusInitial);
      window.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("keydown", trapFocus);
      returnFocus?.focus();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 p-4 backdrop-blur-sm dark:bg-slate-950/50 dark:backdrop-blur-none" role="presentation">
      <div ref={dialogRef} tabIndex={-1} className="flex max-h-[90vh] w-full max-w-5xl flex-col glass-strong overflow-hidden rounded-2xl dark:shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="template-gallery-title">
        <div className="flex shrink-0 items-start justify-between gap-4 border-b px-5 py-4 sm:px-6">
          <div>
            <p className="eyebrow">Resume templates</p>
            <h2 id="template-gallery-title" className="mt-1 text-xl font-semibold">Choose a template</h2>
            <p className="mt-1 text-sm text-muted-foreground">Templates change presentation only. Your saved content stays the same.</p>
          </div>
          <Button type="button" size="icon" variant="ghost" aria-label="Close template gallery" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>
        <div className="min-h-0 overflow-y-auto px-5 py-5 sm:px-6">
          <TemplateFilterChips value={filter} onChange={setFilter} />
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map((template) => {
              const selected = layout.templateKey === template.key;
              return (
                <button key={template.key} type="button" aria-label={`Use ${template.name} template`} aria-pressed={selected} onClick={() => { onSelect(template.key as TemplateKey); onClose(); }} className={cn("min-w-0 rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", selected ? "border-ring bg-accent ring-2 ring-accent" : "border-border bg-surface-muted hover:border-muted-foreground")}>
                  <TemplateThumbnail content={thumbnailContentFor(content, template)} layout={layoutForTemplate(layout, template)} />
                  <div className="mt-3 flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">{template.name}</span>
                    <TemplateBadges template={template} />
                  </div>
                  {template.description && <p className="mt-1 text-xs leading-5 text-muted-foreground">{template.description}</p>}
                  {template.hidden && <p className="mt-1 text-[11px] text-muted-foreground">Retired template. You can keep using it, but it won't be offered for new resumes.</p>}
                  {!template.atsSafe && <p className="mt-1 text-[11px] text-warning">Two-column layout — review ATS compatibility.</p>}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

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

const densityOptions: Array<{ key: BuilderLayout["densityKey"]; name: string; glyphClass: string }> = [
  { key: "compact", name: "Small", glyphClass: "text-base" },
  { key: "comfortable", name: "Normal", glyphClass: "text-xl" },
  { key: "airy", name: "Large", glyphClass: "text-2xl" }
];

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

/** Label, current value and an icon-only reset, kept on one line in the narrow settings column. */
function SettingHeader({ htmlFor, label, value, onReset }: { htmlFor: string; label: string; value: string; onReset: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <Label htmlFor={htmlFor} className="min-w-0 flex-1 truncate">{label}</Label>
      <span className="whitespace-nowrap text-xs font-medium tabular-nums text-subtle">{value}</span>
      <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-muted-foreground" aria-label={`Reset ${label.toLowerCase()}`} title="Reset" onClick={onReset}><RotateCcw className="h-3.5 w-3.5" /></Button>
    </div>
  );
}

function SpacingRange({ id, field, value, onValueChange, onValueCommit }: { id: string; field: SpacingField; value: number; onValueChange: (value: number) => void; onValueCommit: (value: number) => void }) {
  const control = spacingControls[field];
  const updateValue = (values: number[], callback: (value: number) => void) => callback(values[0] ?? value);
  return (
    <div className="space-y-2">
      <SettingHeader htmlFor={id} label={control.label} value={formatSpacingValue(field, value)} onReset={() => { onValueChange(control.defaultValue); onValueCommit(control.defaultValue); }} />
      <Slider id={id} min={control.min} max={control.max} step={control.step} value={[value]} onValueChange={(values) => updateValue(values, onValueChange)} onValueCommit={(values) => updateValue(values, onValueCommit)} aria-label={control.label} aria-valuetext={formatSpacingValue(field, value)} />
      <div className="flex justify-between gap-2 text-[11px] text-muted-foreground"><span>{formatSpacingValue(field, control.min)}</span><span>{formatSpacingValue(field, control.max)}</span></div>
    </div>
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
  const hasPhoto = useHasResumePhoto();
  const selectTemplate = (templateKey: TemplateKey) => {
    const template = getTemplateDef(templateKey);
    setLiveLayout(null);
    setLayout({ ...layoutForTemplate(layout, template), atsSafe: template.atsSafe });
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Design and formatting</CardTitle>
          <CardDescription>Set the look of your resume.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs defaultValue="template" className="w-full">
            <TabsList className="grid h-9 w-full grid-cols-3" aria-label="Resume design settings">
              <TabsTrigger value="template" className="min-w-0 px-1 text-[11px] sm:px-2 sm:text-xs">Template</TabsTrigger>
              <TabsTrigger value="text" className="min-w-0 px-1 text-[11px] sm:px-2 sm:text-xs">Text</TabsTrigger>
              <TabsTrigger value="layout" className="min-w-0 px-1 text-[11px] sm:px-2 sm:text-xs">Layout</TabsTrigger>
            </TabsList>

            <TabsContent value="template" className="space-y-5">
              <div className="space-y-3">
                <Label>Current template</Label>
                <div className="rounded-xl border border-border bg-surface-muted p-2">
                  <TemplateThumbnail content={thumbnailContentFor(content, currentTemplate)} layout={layout} />
                  <div className="flex items-center justify-between gap-3 px-1 pb-1 pt-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{currentTemplate.name}</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">{currentTemplate.atsSafe ? "ATS-safe" : "Review ATS compatibility"}</p>
                    </div>
                    <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={() => setTemplateDialogOpen(true)}>Change template</Button>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Profile photo</Label>
                {!currentTemplate.supportsPhoto ? (
                  <p className="text-xs leading-5 text-muted-foreground">{currentTemplate.name} doesn't show a photo. Templates marked Photo do.</p>
                ) : hasPhoto ? (
                  <label htmlFor="final-show-photo" className="flex cursor-pointer items-center gap-3 rounded-xl border border-border px-3 py-2.5 text-sm">
                    <input id="final-show-photo" type="checkbox" className="h-4 w-4 shrink-0 accent-[hsl(var(--ring))]" checked={layout.showPhoto !== false} onChange={(event) => updateLayout("showPhoto", event.target.checked)} />
                    <span>Show photo on this resume</span>
                  </label>
                ) : (
                  <p className="text-xs leading-5 text-muted-foreground">Add a photo in step 1, Heading, to show it on this template.</p>
                )}
              </div>

              <div className="space-y-3">
                <Label>Accent color</Label>
                <div className="flex flex-wrap gap-2">
                  {accentOptions.map((option) => (
                    <button key={option.key} type="button" aria-label={`Use ${option.name} accent`} aria-pressed={layout.accentColor === option.key} onClick={() => updateLayout("accentColor", option.key)} className={cn("flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition", layout.accentColor === option.key ? "border-ring ring-2 ring-accent" : "border-border hover:border-muted-foreground")}>
                      <span className={cn("h-4 w-4 rounded-full", option.swatch)} />{option.name}
                    </button>
                  ))}
                </div>
              </div>
            </TabsContent>

            <TabsContent value="text" className="space-y-5">
              <div className="space-y-3">
                <Label>Font size</Label>
                <div className="grid grid-cols-3 gap-2">
                  {densityOptions.map((option) => (
                    <button key={option.key} type="button" aria-label={`Use ${option.name.toLowerCase()} font size`} aria-pressed={layout.densityKey === option.key} onClick={() => updateLayout("densityKey", option.key)} className={cn("min-w-0 rounded-xl border px-1 py-3 text-center transition", layout.densityKey === option.key ? "border-ring bg-accent ring-2 ring-accent" : "border-border hover:border-muted-foreground")}>
                      <span className={cn("block font-serif font-semibold leading-none", option.glyphClass)} aria-hidden="true">A</span>
                      <span className="mt-2 block text-xs font-medium">{option.name}</span>
                      <span className="mt-0.5 block text-[11px] tabular-nums text-muted-foreground">{formatPoints(densityFontSizes[option.key] * (currentTemplate.defaults.fontScale ?? 1))}</span>
                    </button>
                  ))}
                </div>
                <p className="text-[11px] leading-4 text-muted-foreground">Body text size for this template. Most resume guides suggest 10–12 pt.</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="final-typography">Font</Label>
                <select id="final-typography" value={layout.typographyKey} onChange={(event) => updateLayout("typographyKey", event.target.value as BuilderLayout["typographyKey"])} className="flex h-11 w-full rounded-xl border border-input bg-field px-3 text-sm outline-none focus:ring-2 focus:ring-ring">
                  {fontGroups.map((group) => (
                    <optgroup key={group} label={group}>
                      {FONTS.filter((font) => font.group === group).map((font: FontDef) => <option key={font.key} value={font.key}>{font.note ? `${font.label} (${font.note})` : font.label}</option>)}
                    </optgroup>
                  ))}
                </select>
              </div>
            </TabsContent>

            <TabsContent value="layout" className="space-y-5">
              <div className="space-y-5">
                <h3 className="text-sm font-semibold text-foreground">Page margins</h3>
                <div className="space-y-2">
                  <SettingHeader htmlFor="final-page-margin-vertical" label="Top and bottom" value={`${pageMargin.top} mm`} onReset={() => commitPageMargin("vertical", DEFAULT_PAGE_MARGIN.top)} />
                  <Slider id="final-page-margin-vertical" min={10} max={30} step={1} value={[pageMargin.top]} onValueChange={([value]) => previewPageMargin("vertical", value ?? pageMargin.top)} onValueCommit={([value]) => commitPageMargin("vertical", value ?? pageMargin.top)} aria-label="Top and bottom" aria-valuetext={`${pageMargin.top} mm`} />
                  <div className="flex justify-between text-[11px] text-muted-foreground"><span>10 mm</span><span>30 mm</span></div>
                </div>
                <div className="space-y-2">
                  <SettingHeader htmlFor="final-page-margin-horizontal" label="Left and right" value={`${pageMargin.left} mm`} onReset={() => commitPageMargin("horizontal", DEFAULT_PAGE_MARGIN.left)} />
                  <Slider id="final-page-margin-horizontal" min={10} max={30} step={1} value={[pageMargin.left]} onValueChange={([value]) => previewPageMargin("horizontal", value ?? pageMargin.left)} onValueCommit={([value]) => commitPageMargin("horizontal", value ?? pageMargin.left)} aria-label="Left and right" aria-valuetext={`${pageMargin.left} mm`} />
                  <div className="flex justify-between text-[11px] text-muted-foreground"><span>10 mm</span><span>30 mm</span></div>
                </div>
                <SpacingRange id="final-spacing" field="sectionSpacing" value={(liveLayout ?? layout).sectionSpacing} onValueChange={(value) => previewSpacing("sectionSpacing", value)} onValueCommit={(value) => commitSpacing("sectionSpacing", value)} />
                <SpacingRange id="final-paragraph-spacing" field="paragraphSpacing" value={(liveLayout ?? layout).paragraphSpacing} onValueChange={(value) => previewSpacing("paragraphSpacing", value)} onValueCommit={(value) => commitSpacing("paragraphSpacing", value)} />
                <SpacingRange id="final-line-spacing" field="lineSpacing" value={(liveLayout ?? layout).lineSpacing} onValueChange={(value) => previewSpacing("lineSpacing", value)} onValueCommit={(value) => commitSpacing("lineSpacing", value)} />
              </div>

              <section className="space-y-3 border-t border-border pt-5" aria-labelledby="final-section-order-title">
                <div>
                  <h3 id="final-section-order-title" className="text-sm font-semibold text-foreground">Section order</h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">Drag rows, or use the arrows.</p>
                </div>
                <div className="space-y-2" role="list" aria-label="Resume section order">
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
                      className={cn("flex cursor-grab select-none items-center gap-1.5 rounded-xl border bg-card py-1.5 pl-2 pr-1 outline-none transition duration-200 active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-ring", dragOverSection === key && draggedSection !== key ? "border-ring bg-accent ring-2 ring-accent" : "border-border", draggedSection === key && "opacity-50")}
                    >
                      <GripVertical className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium" title={sectionLabel(key)}>{sectionLabel(key)}</span>
                      <div className="flex shrink-0 gap-0.5">
                        <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label={`Move ${sectionLabel(key)} up`} onClick={() => moveSection(key, -1)} disabled={index === 0}><ArrowUp className="h-4 w-4" /></Button>
                        <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label={`Move ${sectionLabel(key)} down`} onClick={() => moveSection(key, 1)} disabled={index === visibleSectionKeys.length - 1}><ArrowDown className="h-4 w-4" /></Button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
      {templateDialogOpen && <TemplateGalleryDialog content={content} layout={layout} onClose={closeTemplateDialog} onSelect={selectTemplate} />}
    </>
  );
}
