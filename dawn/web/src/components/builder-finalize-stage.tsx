import { useState, type ReactNode } from "react";
import { BuilderFinalizeDownload, BuilderJobCheck, BuilderSaveVersion } from "@/components/builder-finalize-actions";
import { BuilderFinalizeDesign } from "@/components/builder-finalize-design";
import { BuilderFinalizeHealth } from "@/components/builder-finalize-health";
import { BuilderFinalizeIssues } from "@/components/builder-finalize-issues";
import { BuilderFinalizePreview } from "@/components/builder-finalize-preview";
import { BuilderFinalizeSpellcheck } from "@/components/builder-finalize-spellcheck";
import { TextButton, type UpdateContent } from "@/components/builder-stage-layout";
import type { BuilderContent, BuilderLayout, BuilderResumeHealth, BuilderResumeIssue } from "@/lib/types";
import { DEFAULT_PAGE_MARGIN } from "@/lib/types";
import { useMediaQuery } from "@/lib/use-media-query";

type FinalizeStageProps = {
  resumeId: string;
  resumeName: string;
  content: BuilderContent;
  updateContent: UpdateContent;
  layout: BuilderLayout;
  setLayout: (layout: BuilderLayout) => void;
  issues: BuilderResumeIssue[];
  validationPending: boolean;
  validationError: string | null;
  health?: BuilderResumeHealth;
  healthStale: boolean;
  healthLoading: boolean;
  onValidateNow: (content: BuilderContent) => Promise<BuilderResumeIssue[]>;
  onFocusIssue: (issue: BuilderResumeIssue) => void;
  onSaveNow: () => Promise<unknown>;
  onFinish: () => void;
};

function Part({ children }: { children: ReactNode }) {
  return <section className="mt-5 border-t border-border pt-5">{children}</section>;
}

/** The last step: how the resume looks, what is left to fix, and the downloads. */
export function FinalizeStage({ resumeId, resumeName, content, updateContent, layout, setLayout, issues, validationPending, validationError, health, healthStale, healthLoading, onValidateNow, onFocusIssue, onSaveNow, onFinish }: FinalizeStageProps) {
  const [liveLayout, setLiveLayout] = useState<BuilderLayout | null>(null);
  const [pageCount, setPageCount] = useState(1);
  const sideBySide = useMediaQuery("(min-width: 768px)");
  const shownLayout = liveLayout ?? layout;
  // While an edit is checked, keep the last answer, so Dee doesn't come and go.
  const [ready, setReady] = useState(false);
  const readyNow = validationPending ? ready : !validationError && issues.length === 0;
  if (readyNow !== ready) setReady(readyNow);
  const design = (
    <div key="design" className="px-5 py-8 sm:px-7 md:col-start-1 md:row-span-2 md:row-start-1">
      <BuilderFinalizeDesign content={content} layout={layout} setLayout={setLayout} liveLayout={liveLayout} setLiveLayout={setLiveLayout} />
    </div>
  );
  const preview = (
    <div key="preview" className="min-w-0 bg-canvas md:col-span-2 md:row-start-3 xl:col-span-1 xl:col-start-2 xl:row-span-2 xl:row-start-1">
      <div className="xl:sticky xl:top-[6.75rem] xl:max-h-[calc(100vh-6.75rem)] xl:overflow-y-auto"><BuilderFinalizePreview content={content} layout={shownLayout} pageMargin={shownLayout.pageMargin ?? DEFAULT_PAGE_MARGIN} ready={ready} pageCount={pageCount} onPageCountChange={setPageCount} /></div>
    </div>
  );
  const download = (
    <div key="download" className="px-5 py-8 sm:px-7 md:col-start-2 md:row-start-1 md:pb-0 xl:col-start-3">
      <h1 className="text-balance text-[2rem] font-semibold leading-tight tracking-tight">{ready ? "Your resume is ready" : "Download"}</h1>
      <BuilderFinalizeIssues issues={issues} validationPending={validationPending} validationError={validationError} pageCount={pageCount} content={content} onValidateNow={onValidateNow} onFocusIssue={onFocusIssue} />
      <BuilderFinalizeDownload resumeId={resumeId} resumeName={resumeName} content={content} layout={layout} issues={issues} validationPending={validationPending} onValidateNow={onValidateNow} onFocusIssue={onFocusIssue} onSaveNow={onSaveNow} />
    </div>
  );
  const extras = (
    <div key="extras" className="px-5 pb-8 sm:px-7 md:col-start-2 md:row-start-2 xl:col-start-3">
      <Part>
        <h2 className="text-lg font-semibold">Applying for a job?</h2>
        <p className="mt-1 text-muted-foreground">See how this resume fits it first.</p>
        <BuilderJobCheck resumeId={resumeId} onSaveNow={onSaveNow} />
      </Part>
      <Part><BuilderFinalizeHealth resumeId={resumeId} content={content} health={health} healthStale={healthStale} healthLoading={healthLoading} onSaveNow={onSaveNow} onFocusIssue={onFocusIssue} /></Part>
      <Part><BuilderFinalizeSpellcheck resumeId={resumeId} content={content} updateContent={updateContent} layout={layout} onLayoutChange={(nextLayout) => { setLiveLayout(null); setLayout(nextLayout); }} /></Part>
      <Part>
        <h2 className="text-lg font-semibold">Keep a copy</h2>
        <p className="mt-1 text-muted-foreground">Save this version, so there's a record of it.</p>
        <BuilderSaveVersion resumeId={resumeId} onSaveNow={onSaveNow} />
      </Part>
      <Part><TextButton onClick={onFinish}>Save and go to Overview</TextButton></Part>
    </div>
  );
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-2 md:grid-rows-[auto_1fr_auto] xl:grid-cols-[18.5rem_minmax(0,1fr)_20.5rem] xl:grid-rows-[auto_1fr]">
      {/* One column on phones, so what people came for goes first. The order here is also the order for keyboards and screen readers. */}
      {sideBySide ? [design, preview, download, extras] : [download, preview, design, extras]}
    </div>
  );
}
