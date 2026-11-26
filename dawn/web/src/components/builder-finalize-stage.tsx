import { useState } from "react";
import { BuilderFinalizeActions } from "@/components/builder-finalize-actions";
import { BuilderFinalizeDesign } from "@/components/builder-finalize-design";
import { BuilderFinalizeHealth } from "@/components/builder-finalize-health";
import { BuilderFinalizeIssues } from "@/components/builder-finalize-issues";
import { BuilderFinalizePreview } from "@/components/builder-finalize-preview";
import { BuilderFinalizeSpellcheck } from "@/components/builder-finalize-spellcheck";
import type { BuilderContent, BuilderLayout, BuilderResumeHealth, BuilderResumeIssue } from "@/lib/types";
import { DEFAULT_PAGE_MARGIN } from "@/lib/types";
import { StageIntro } from "@/components/builder-stage-layout";

export function FinalizeStage({ resumeId, resumeName, content, updateContent, layout, setLayout, issues, validationPending, validationError, health, healthStale, healthLoading, onValidateNow, onFocusIssue, onSaveNow, onFinish }: { resumeId: string; resumeName: string; content: BuilderContent; updateContent: (updater: (current: BuilderContent) => BuilderContent) => void; layout: BuilderLayout; setLayout: (layout: BuilderLayout) => void; issues: BuilderResumeIssue[]; validationPending: boolean; validationError: string | null; health?: BuilderResumeHealth; healthStale: boolean; healthLoading: boolean; onValidateNow: (content: BuilderContent) => Promise<BuilderResumeIssue[]>; onFocusIssue: (issue: BuilderResumeIssue) => void; onSaveNow: () => Promise<unknown>; onFinish: () => void }) {
  const [liveLayout, setLiveLayout] = useState<BuilderLayout | null>(null);
  const pageMargin = (liveLayout ?? layout).pageMargin ?? DEFAULT_PAGE_MARGIN;
  const issueErrorCount = issues.filter((issue) => issue.severity === "error").length;
  return (
    <StageIntro
      eyebrow="Step 7 of 7"
      title="Review your resume"
      description="Adjust the design, then download or finish."
      wide
    >
      <BuilderFinalizeIssues
        issues={issues}
        issueErrorCount={issueErrorCount}
        validationPending={validationPending}
        validationError={validationError}
        content={content}
        onValidateNow={onValidateNow}
        onFocusIssue={onFocusIssue}
      />
      <BuilderFinalizeHealth resumeId={resumeId} content={content} health={health} healthStale={healthStale} healthLoading={healthLoading} onSaveNow={onSaveNow} onFocusIssue={onFocusIssue} />
      <div className="grid items-start gap-8 xl:grid-cols-[minmax(250px,280px)_minmax(0,1fr)_minmax(190px,220px)]">
        <div className="space-y-5">
          <BuilderFinalizeDesign content={content} layout={layout} setLayout={setLayout} liveLayout={liveLayout} setLiveLayout={setLiveLayout} />
          <BuilderFinalizeSpellcheck
            resumeId={resumeId}
            content={content}
            updateContent={updateContent}
            layout={layout}
            onLayoutChange={(nextLayout) => { setLiveLayout(null); setLayout(nextLayout); }}
          />
        </div>

        <BuilderFinalizePreview
          content={content}
          layout={liveLayout ?? layout}
          pageMargin={pageMargin}
          validationPending={validationPending}
          validationError={validationError}
          issueErrorCount={issueErrorCount}
        />

        <BuilderFinalizeActions
          resumeId={resumeId}
          resumeName={resumeName}
          content={content}
          layout={layout}
          issues={issues}
          validationPending={validationPending}
          onValidateNow={onValidateNow}
          onFocusIssue={onFocusIssue}
          onSaveNow={onSaveNow}
          onFinish={onFinish}
        />
      </div>
    </StageIntro>
  );
}
