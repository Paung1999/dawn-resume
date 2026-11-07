import type { BuilderContent, BuilderLayout } from "@/lib/types";
import { getTemplateDef } from "@/lib/template-registry";
import { ResumeHighlightProvider } from "@/components/resume-primitives";

export { buildBuilderPreviewSections } from "@/components/resume-primitives";

type BuilderResumePaperProps = {
  content: BuilderContent;
  layout: BuilderLayout;
  highlightSection?: "heading" | "education" | "experience" | "skills" | "additional" | "summary";
};

export function BuilderResumePaper({ content, layout, highlightSection }: BuilderResumePaperProps) {
  const { Component } = getTemplateDef(layout.templateKey);
  return (
    <ResumeHighlightProvider section={highlightSection}>
      <Component content={content} layout={layout} />
    </ResumeHighlightProvider>
  );
}
