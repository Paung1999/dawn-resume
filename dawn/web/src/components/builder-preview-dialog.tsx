import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { BuilderResumePaper } from "@/components/builder-resume-paper";
import { PaperPreview } from "@/components/paper-preview";
import type { BuilderContent, BuilderLayout } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { type StageKey } from "@/components/builder-stage-rules";

export function BuilderPreviewDialog({ content, layout, highlightSection, onClose }: { content: BuilderContent; layout: BuilderLayout; highlightSection?: Exclude<StageKey, "finalize">; onClose: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusInitial = window.requestAnimationFrame(() => {
      const firstFocusable = dialogRef.current?.querySelector<HTMLElement>("button, input, textarea, select, [href], [tabindex]:not([tabindex='-1'])");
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
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>("button, input, textarea, select, [href], [tabindex]:not([tabindex='-1'])")).filter((element) => !element.hasAttribute("disabled"));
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

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 p-4 backdrop-blur-sm dark:bg-slate-950/50 dark:backdrop-blur-none" role="presentation"><div ref={dialogRef} tabIndex={-1} className="flex max-h-[90vh] w-full max-w-4xl flex-col glass-strong overflow-hidden rounded-2xl dark:shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="builder-preview-dialog-title"><div className="flex shrink-0 items-center justify-between gap-4 border-b px-5 py-4"><div><p className="eyebrow">Resume preview</p><h2 id="builder-preview-dialog-title" className="mt-1 text-xl font-semibold">Your resume</h2></div><Button type="button" size="icon" variant="ghost" aria-label="Close resume preview" onClick={onClose}><X className="h-5 w-5" /></Button></div><div className="min-h-0 overflow-y-auto"><PaperPreview><BuilderResumePaper content={content} layout={layout} highlightSection={highlightSection} /></PaperPreview></div></div></div>;
}
