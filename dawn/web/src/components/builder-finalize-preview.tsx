import { useState } from "react";
import { BuilderResumePaper } from "@/components/builder-resume-paper";
import { CheckField } from "@/components/builder-stage-layout";
import { Dee } from "@/components/dee";
import { PaperPreview } from "@/components/paper-preview";
import type { BuilderContent, BuilderLayout } from "@/lib/types";

export function BuilderFinalizePreview({ content, layout, pageMargin, ready, pageCount, onPageCountChange }: { content: BuilderContent; layout: BuilderLayout; pageMargin: BuilderLayout["pageMargin"]; ready: boolean; pageCount: number; onPageCountChange: (count: number) => void }) {
  const [showPageBreaks, setShowPageBreaks] = useState(true);
  return (
    <section aria-label="Resume preview">
      {/* Outside the print sheet, so Dee is never printed. The negative margin puts the feet on the paper's top edge. */}
      {ready && <div className="pointer-events-none relative z-10 mx-auto -mb-4 flex max-w-[52rem] justify-end pr-12 pt-6 sm:-mb-8 sm:pr-16 print:hidden"><Dee pose="crow" className="w-36 sm:w-[14.6875rem]" /></div>}
      <div id="resume-preview" className="builder-print-sheet mx-auto max-w-[52rem]">
        <PaperPreview pageMargin={pageMargin} showPageBreaks={showPageBreaks && pageCount > 1} onPageCountChange={onPageCountChange}>
          <BuilderResumePaper content={content} layout={layout} />
        </PaperPreview>
      </div>
      {pageCount > 1 && <div className="mx-auto max-w-[52rem] px-4 pb-6 sm:px-8"><CheckField checked={showPageBreaks} onChange={(event) => setShowPageBreaks(event.target.checked)}>Show where pages end</CheckField></div>}
    </section>
  );
}
