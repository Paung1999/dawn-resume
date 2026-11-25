import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { ArrowDown, ArrowUp, GripVertical, X } from "lucide-react";
import { BuilderResumePaper, buildBuilderPreviewSections } from "@/components/builder-resume-paper";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { galleryTemplates, getTemplateDef, type TemplateCategory, type TemplateDefinition, type TemplateKey } from "@/lib/template-registry";
import { templateSamples } from "@/lib/template-samples";
import { FONTS } from "@/lib/font-registry";
import type { BuilderContent, BuilderLayout } from "@/lib/types";
import { DEFAULT_PAGE_MARGIN } from "@/lib/types";
import { cn } from "@/lib/utils";

export const accentOptions: Array<{ key: BuilderLayout["accentColor"]; name: string; swatch: string }> = [
  { key: "navy", name: "Navy", swatch: "bg-slate-950" },
  { key: "teal", name: "Teal", swatch: "bg-teal-600" },
  { key: "slate", name: "Slate", swatch: "bg-slate-500" },
  { key: "burgundy", name: "Burgundy", swatch: "bg-rose-900" },
  { key: "forest", name: "Forest", swatch: "bg-emerald-800" }
];

const A4_WIDTH_PX = 794;

function isPopulated(value: string | undefined) {
  return Boolean(value?.trim());
}

function isResumeMostlyEmpty(content: BuilderContent) {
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
function layoutForTemplate(layout: BuilderLayout, template: TemplateDefinition): BuilderLayout {
  return { ...layout, templateKey: template.key as TemplateKey, typographyKey: template.defaultFont ?? layout.typographyKey };
}

/** The user's resume once it has enough content to judge a template by, otherwise the template's own sample resume. */
function thumbnailContentFor(content: BuilderContent, template: TemplateDefinition) {
  return isResumeMostlyEmpty(content) ? templateSamples[template.sample ?? "design"] : content;
}

/** First page of a template, scaled to fill the card width at A4 proportions. */
const TemplateThumbnail = memo(function TemplateThumbnail({ content, layout }: { content: BuilderContent; layout: BuilderLayout }) {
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
    <div ref={frameRef} aria-hidden="true" className="template-thumbnail pointer-events-none relative w-full min-w-0 overflow-hidden rounded-lg border border-slate-200 bg-white" style={{ aspectRatio: "210 / 297" }}>
      <div className="absolute left-0 top-0" style={{ width: A4_WIDTH_PX, transform: `scale(${scale})`, transformOrigin: "top left" }}>
        <BuilderResumePaper content={content} layout={layout} />
      </div>
    </div>
  );
});

type TemplateFilter = "all" | "ats-safe" | TemplateCategory;

const templateFilters: Array<{ key: TemplateFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "ats-safe", label: "ATS-safe" },
  { key: "classic", label: "Classic" },
  { key: "modern", label: "Modern" },
  { key: "minimal", label: "Minimal" }
];

function TemplateGalleryDialog({ content, layout, onClose, onSelect }: { content: BuilderContent; layout: BuilderLayout; onClose: () => void; onSelect: (templateKey: TemplateKey) => void }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<TemplateFilter>("all");
  const templates = galleryTemplates(layout.templateKey).filter((template) => filter === "all" || (filter === "ats-safe" ? template.atsSafe : template.category === filter));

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="presentation">
      <div ref={dialogRef} tabIndex={-1} className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="template-gallery-title">
        <div className="flex shrink-0 items-start justify-between gap-4 border-b px-5 py-4 sm:px-6">
          <div>
            <p className="eyebrow">Resume templates</p>
            <h2 id="template-gallery-title" className="mt-1 text-xl font-semibold">Choose a template</h2>
            <p className="mt-1 text-sm text-muted-foreground">Templates change presentation only. Your saved content stays the same.</p>
          </div>
          <Button type="button" size="icon" variant="ghost" aria-label="Close template gallery" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>
        <div className="min-h-0 overflow-y-auto px-5 py-5 sm:px-6">
          <div className="flex flex-wrap gap-2" aria-label="Filter templates">
            {templateFilters.map((option) => (
              <button key={option.key} type="button" aria-pressed={filter === option.key} onClick={() => setFilter(option.key)} className={cn("rounded-full border px-3 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500", filter === option.key ? "border-teal-600 bg-teal-50 text-teal-900" : "border-slate-200 text-slate-600 hover:border-slate-400")}>{option.label}</button>
            ))}
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map((template) => {
              const selected = layout.templateKey === template.key;
              return (
                <button key={template.key} type="button" aria-label={`Use ${template.name} template`} aria-pressed={selected} onClick={() => { onSelect(template.key as TemplateKey); onClose(); }} className={cn("min-w-0 rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500", selected ? "border-teal-600 bg-teal-50 ring-2 ring-teal-100" : "border-slate-200 bg-slate-50 hover:border-slate-400")}>
                  <TemplateThumbnail content={thumbnailContentFor(content, template)} layout={layoutForTemplate(layout, template)} />
                  <div className="mt-3 flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">{template.name}</span>
                    {template.atsSafe && <Badge className="shrink-0 border-teal-200 bg-teal-50 text-[10px] text-teal-800">ATS-safe</Badge>}
                  </div>
                  {template.description && <p className="mt-1 text-xs leading-5 text-slate-600">{template.description}</p>}
                  {template.hidden && <p className="mt-1 text-[11px] text-slate-500">Retired template. You can keep using it, but it won't be offered for new resumes.</p>}
                  {!template.atsSafe && <p className="mt-1 text-[11px] text-amber-700">Two-column layout — review ATS compatibility.</p>}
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

const typographyOptions: Array<{ key: BuilderLayout["typographyKey"]; name: string }> = FONTS.map(({ key, label }) => ({ key, name: label }));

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

function SpacingRange({ id, field, value, onValueChange, onValueCommit }: { id: string; field: SpacingField; value: number; onValueChange: (value: number) => void; onValueCommit: (value: number) => void }) {
  const control = spacingControls[field];
  const updateValue = (values: number[], callback: (value: number) => void) => callback(values[0] ?? value);
  return <div className="space-y-2"><div className="flex items-center justify-between gap-2"><Label htmlFor={id}>{control.label}</Label><div className="flex items-center gap-2"><span className="whitespace-nowrap text-xs font-medium text-slate-700">{formatSpacingValue(field, value)}</span><Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => { onValueChange(control.defaultValue); onValueCommit(control.defaultValue); }}>Reset</Button></div></div><Slider id={id} min={control.min} max={control.max} step={control.step} value={[value]} onValueChange={(values) => updateValue(values, onValueChange)} onValueCommit={(values) => updateValue(values, onValueCommit)} aria-label={control.label} aria-valuetext={formatSpacingValue(field, value)} /><div className="flex justify-between gap-2 text-[11px] text-muted-foreground"><span>{formatSpacingValue(field, control.min)}</span><span>{formatSpacingValue(field, control.max)}</span></div></div>;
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
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-2">
                  <TemplateThumbnail content={thumbnailContentFor(content, currentTemplate)} layout={layout} />
                  <div className="flex items-center justify-between gap-3 px-1 pb-1 pt-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{currentTemplate.name}</p>
                      <p className="mt-1 text-[11px] text-slate-500">{currentTemplate.atsSafe ? "ATS-safe" : "Review ATS compatibility"}</p>
                    </div>
                    <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={() => setTemplateDialogOpen(true)}>Change template</Button>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <Label>Accent color</Label>
                <div className="flex flex-wrap gap-2">
                  {accentOptions.map((option) => (
                    <button key={option.key} type="button" aria-label={`Use ${option.name} accent`} onClick={() => updateLayout("accentColor", option.key)} className={cn("flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition", layout.accentColor === option.key ? "border-teal-600 ring-2 ring-teal-100" : "border-slate-200 hover:border-slate-400")}>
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
                    <button key={option.key} type="button" aria-label={`Use ${option.name.toLowerCase()} font size`} onClick={() => updateLayout("densityKey", option.key)} className={cn("rounded-xl border px-3 py-3 text-center transition", layout.densityKey === option.key ? "border-teal-600 bg-teal-50 ring-2 ring-teal-100" : "border-slate-200 hover:border-slate-400")}>
                      <span className={cn("block font-serif font-semibold leading-none", option.glyphClass)}>A</span>
                      <span className="mt-2 block text-xs font-medium">{option.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="final-typography">Font</Label>
                <select id="final-typography" value={layout.typographyKey} onChange={(event) => updateLayout("typographyKey", event.target.value as BuilderLayout["typographyKey"])} className="flex h-11 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring">
                  {typographyOptions.map((option) => <option key={option.key} value={option.key}>{option.name}</option>)}
                </select>
              </div>
            </TabsContent>

            <TabsContent value="layout" className="space-y-5">
              <div className="space-y-5">
                <div className="space-y-2">
                  <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2"><Label htmlFor="final-page-margin-vertical">Top and bottom</Label><div className="flex items-center gap-2"><span className="text-xs font-medium text-slate-700">{pageMargin.top} mm</span><Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" aria-label="Reset top and bottom margins" onClick={() => commitPageMargin("vertical", DEFAULT_PAGE_MARGIN.top)}>Reset</Button></div></div>
                      <Slider id="final-page-margin-vertical" min={10} max={30} step={1} value={[pageMargin.top]} onValueChange={([value]) => previewPageMargin("vertical", value ?? pageMargin.top)} onValueCommit={([value]) => commitPageMargin("vertical", value ?? pageMargin.top)} aria-label="Top and bottom" aria-valuetext={`${pageMargin.top} mm`} />
                      <div className="flex justify-between text-[11px] text-muted-foreground"><span>10 mm</span><span>30 mm</span></div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2"><Label htmlFor="final-page-margin-horizontal">Left and right</Label><div className="flex items-center gap-2"><span className="text-xs font-medium text-slate-700">{pageMargin.left} mm</span><Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" aria-label="Reset left and right margins" onClick={() => commitPageMargin("horizontal", DEFAULT_PAGE_MARGIN.left)}>Reset</Button></div></div>
                      <Slider id="final-page-margin-horizontal" min={10} max={30} step={1} value={[pageMargin.left]} onValueChange={([value]) => previewPageMargin("horizontal", value ?? pageMargin.left)} onValueCommit={([value]) => commitPageMargin("horizontal", value ?? pageMargin.left)} aria-label="Left and right" aria-valuetext={`${pageMargin.left} mm`} />
                      <div className="flex justify-between text-[11px] text-muted-foreground"><span>10 mm</span><span>30 mm</span></div>
                    </div>
                  </div>
                </div>
                <SpacingRange id="final-spacing" field="sectionSpacing" value={(liveLayout ?? layout).sectionSpacing} onValueChange={(value) => previewSpacing("sectionSpacing", value)} onValueCommit={(value) => commitSpacing("sectionSpacing", value)} />
                <SpacingRange id="final-paragraph-spacing" field="paragraphSpacing" value={(liveLayout ?? layout).paragraphSpacing} onValueChange={(value) => previewSpacing("paragraphSpacing", value)} onValueCommit={(value) => commitSpacing("paragraphSpacing", value)} />
                <SpacingRange id="final-line-spacing" field="lineSpacing" value={(liveLayout ?? layout).lineSpacing} onValueChange={(value) => previewSpacing("lineSpacing", value)} onValueCommit={(value) => commitSpacing("lineSpacing", value)} />
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Section order</CardTitle>
                  <CardDescription>Drag rows to reorder.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2" role="list" aria-label="Resume section order">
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
                      className={cn("flex cursor-grab select-none items-center gap-2 rounded-xl border bg-white p-3 outline-none transition duration-200 active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-teal-500", dragOverSection === key && draggedSection !== key ? "border-teal-500 bg-teal-50 ring-2 ring-teal-100" : "border-slate-200", draggedSection === key && "opacity-50")}
                    >
                      <GripVertical className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium" title={sectionLabel(key)}>{sectionLabel(key)}</span>
                      <div className="flex w-[5.5rem] shrink-0 justify-end gap-1">
                        <Button type="button" size="icon" variant="ghost" aria-label={`Move ${sectionLabel(key)} up`} onClick={() => moveSection(key, -1)} disabled={index === 0}><ArrowUp className="h-4 w-4" /></Button>
                        <Button type="button" size="icon" variant="ghost" aria-label={`Move ${sectionLabel(key)} down`} onClick={() => moveSection(key, 1)} disabled={index === visibleSectionKeys.length - 1}><ArrowDown className="h-4 w-4" /></Button>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
      {templateDialogOpen && <TemplateGalleryDialog content={content} layout={layout} onClose={closeTemplateDialog} onSelect={selectTemplate} />}
    </>
  );
}
