import type { ReactNode } from "react";
import { buildBuilderPreviewSections, Entry, getAccentColor, Header, ResumePage, Section, type ResumeLayoutSettings, type ResumeTemplateProps } from "@/components/resume-primitives";
import type { BuilderPreviewSection } from "@/lib/types";

export type TemplateDefaults = {
  headerStyle: "plain" | "banner" | "modern" | "compact";
  headingStyle: "rule" | "caps" | "accentBar" | "small-caps-rule" | "accent";
  columns: 1 | 2;
  fontScale?: number;
  sectionGapScale?: number;
  paragraphGapScale?: number;
  lineHeightScale?: number;
};

export const LEDGER_FINANCE_DEFAULTS: TemplateDefaults = {
  headerStyle: "plain", headingStyle: "small-caps-rule", columns: 1
};
export const MODERN_LEFT_DATE_DEFAULTS: TemplateDefaults = {
  headerStyle: "modern", headingStyle: "accent", columns: 1
};
export const COMPACT_ONE_PAGE_DEFAULTS: TemplateDefaults = {
  headerStyle: "compact", headingStyle: "small-caps-rule", columns: 1,
  fontScale: 0.84, sectionGapScale: 0.62, paragraphGapScale: 0.55, lineHeightScale: 0.9
};

function pageDefaults(layout: ResumeLayoutSettings, key: string, defaults: TemplateDefaults, header: ReactNode, children: ReactNode) {
  return (
    <ResumePage
      layout={layout}
      templateKey={key}
      headerStyle={defaults.headerStyle}
      headingStyle={defaults.headingStyle}
      columns={defaults.columns}
      fontScale={defaults.fontScale}
      sectionGapScale={defaults.sectionGapScale}
      paragraphGapScale={defaults.paragraphGapScale}
      lineHeightScale={defaults.lineHeightScale}
      header={header}
    >
      {children}
    </ResumePage>
  );
}

function renderSections(
  sections: BuilderPreviewSection[],
  layout: ResumeLayoutSettings,
  headingStyle: TemplateDefaults["headingStyle"],
  options: { datePosition?: "left" | "right"; inlineSkills?: "groups" | "rows" } = {}
) {
  const accent = getAccentColor(layout.accentColor);
  return sections.map((section, sectionIndex) => (
    <Section
      key={section.key}
      title={section.title}
      sectionKey={section.key}
      accent={accent}
      variant={headingStyle}
      style={{ marginTop: sectionIndex === 0 ? undefined : "var(--gap-section)" }}
    >
      {section.key === "skills" && options.inlineSkills === "groups" ? (
        <p className="resume-skills-inline">
          {section.items.map((item, index) => (
            <span key={item.id}>
              {index > 0 && <span aria-hidden="true"> · </span>}
              {item.title && <strong>{item.title}: </strong>}{item.details}
            </span>
          ))}
        </p>
      ) : section.items.map((item) => (
        <Entry
          key={item.id}
          datePosition={options.datePosition}
          inlineTitle={section.key === "skills" && options.inlineSkills === "rows"}
          datesOnTitle={section.key === "experience" || section.key === "education" || section.key === "projects" || section.key === "certifications" || section.key === "awards"}
          compactRow={section.key === "certifications" || section.key === "awards"}
          entry={{
            id: item.id,
            title: item.title,
            org: item.subtitle,
            dates: item.meta,
            details: item.details,
            bullets: item.bullets,
            technologies: item.technologies
          }}
        />
      ))}
    </Section>
  ));
}

export function createLegacyTemplate(key: string, defaults: TemplateDefaults) {
  return function LegacyTemplate({ content, layout }: ResumeTemplateProps) {
    const sections = buildBuilderPreviewSections(content, layout.sectionOrder);
    return pageDefaults(layout, key, defaults,
      <Header
        content={content}
        layout={layout}
        templateKey={key}
        style={defaults.headerStyle === "banner" ? "banner" : "plain"}
        accentBar={defaults.headingStyle === "accentBar"}
      />,
      renderSections(sections, layout, defaults.headingStyle, {
        datePosition: "right",
        inlineSkills: "rows"
      })
    );
  };
}

export function LedgerFinanceTemplate({ content, layout }: ResumeTemplateProps) {
  const key = "ledger_finance";
  const sections = buildBuilderPreviewSections(content, layout.sectionOrder);
  return pageDefaults(layout, key, LEDGER_FINANCE_DEFAULTS,
  <Header content={content} layout={layout} templateKey={key} style="plain" />,
  renderSections(sections, layout, "small-caps-rule", { datePosition: "right", inlineSkills: "groups" }));
}

export function ModernLeftDateTemplate({ content, layout }: ResumeTemplateProps) {
  const key = "modern_left_date";
  const sections = buildBuilderPreviewSections(content, layout.sectionOrder);
  return pageDefaults(layout, key, MODERN_LEFT_DATE_DEFAULTS,
  <Header content={content} layout={layout} templateKey={key} style="modern" />,
  renderSections(sections, layout, "accent", { datePosition: "left", inlineSkills: "rows" }));
}

export function CompactOnePageTemplate({ content, layout }: ResumeTemplateProps) {
  const key = "compact_onepage";
  const sections = buildBuilderPreviewSections(content, layout.sectionOrder);
  return pageDefaults(layout, key, COMPACT_ONE_PAGE_DEFAULTS,
  <Header content={content} layout={layout} templateKey={key} style="compact" />,
  renderSections(sections, layout, "small-caps-rule", { datePosition: "right", inlineSkills: "groups" }));
}
