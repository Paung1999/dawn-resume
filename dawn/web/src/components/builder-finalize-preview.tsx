import { useState } from "react";
import { BuilderResumePaper } from "@/components/builder-resume-paper";
import { PaperPreview } from "@/components/paper-preview";
import type { BuilderContent, BuilderLayout } from "@/lib/types";
import { cn } from "@/lib/utils";

type BuilderFinalizePreviewProps = {
  content: BuilderContent;
  layout: BuilderLayout;
  pageMargin: BuilderLayout["pageMargin"];
  validationPending: boolean;
  validationError: string | null;
  issueErrorCount: number;
};

export function BuilderFinalizePreview({
  content,
  layout,
  pageMargin,
  validationPending,
  validationError,
  issueErrorCount
}: BuilderFinalizePreviewProps) {
  const [showPageBreaks, setShowPageBreaks] = useState(true);
  const [previewPageCount, setPreviewPageCount] = useState(1);

  return (
    <section className="min-w-0 xl:col-start-2" aria-labelledby="paper-preview-title">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <p id="paper-preview-title" className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Paper preview</p>
          <label className="flex items-center gap-1.5 text-xs text-slate-600"><input type="checkbox" checked={showPageBreaks} onChange={(event) => setShowPageBreaks(event.target.checked)} aria-label="Show page breaks" />Show page breaks</label>
          <span className="text-[11px] text-slate-500">Approximate · {previewPageCount} {previewPageCount === 1 ? "page" : "pages"}</span>
        </div>
        <span className={cn("rounded-full border px-2.5 py-1 text-[11px] font-medium", validationPending ? "border-slate-200 bg-slate-50 text-slate-600" : issueErrorCount || validationError ? "border-red-200 bg-red-50 text-red-800" : "border-teal-200 bg-teal-50 text-teal-800")}>{validationPending ? "Checking…" : validationError ? "Review unavailable" : issueErrorCount ? `${issueErrorCount} issues to fix` : "Ready to export"}</span>
      </div>
      <div className="mx-auto w-full max-w-[1040px]">
        <div id="resume-preview" className="builder-print-sheet">
          <PaperPreview pageMargin={pageMargin} showPageBreaks={showPageBreaks} onPageCountChange={setPreviewPageCount}>
            <BuilderResumePaper content={content} layout={layout} />
          </PaperPreview>
        </div>
      </div>
    </section>
  );
}
