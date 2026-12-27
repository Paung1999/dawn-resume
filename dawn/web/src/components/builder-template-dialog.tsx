import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { filterTemplates, layoutForTemplate, TemplateBadges, TemplateFilterChips, TemplateThumbnail, thumbnailContentFor, type TemplateFilter } from "@/components/template-gallery";
import { Button } from "@/components/ui/button";
import { galleryTemplates, type TemplateKey } from "@/lib/template-registry";
import type { BuilderContent, BuilderLayout } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Every template, shown with the person's own resume. */
export function BuilderTemplateDialog({ content, layout, onClose, onSelect }: { content: BuilderContent; layout: BuilderLayout; onClose: () => void; onSelect: (templateKey: TemplateKey) => void }) {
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 dark:bg-slate-950/50" role="presentation">
      <div ref={dialogRef} tabIndex={-1} className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-panel border bg-card" role="dialog" aria-modal="true" aria-labelledby="template-gallery-title">
        <div className="flex shrink-0 items-start justify-between gap-4 border-b px-5 py-4 sm:px-6">
          <div>
            <h2 id="template-gallery-title" className="text-[1.375rem] font-semibold leading-tight">Choose a template</h2>
            <p className="mt-1 text-muted-foreground">Only the look changes. Your words stay the same.</p>
          </div>
          <Button type="button" size="icon" variant="ghost" aria-label="Close template gallery" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>
        <div className="min-h-0 overflow-y-auto px-5 py-5 sm:px-6">
          <TemplateFilterChips value={filter} onChange={setFilter} />
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map((template) => {
              const selected = layout.templateKey === template.key;
              return (
                <button key={template.key} type="button" aria-label={`Use ${template.name} template`} aria-pressed={selected} onClick={() => { onSelect(template.key as TemplateKey); onClose(); }} className={cn("min-w-0 border p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", selected ? "border-brand bg-accent ring-1 ring-brand" : "border-border hover:border-foreground")}>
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
