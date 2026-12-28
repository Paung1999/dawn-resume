import { Fragment, useContext, type CSSProperties, type ReactNode } from "react";
import { Link2, Mail, MapPin, Phone } from "lucide-react";
import {
  buildBuilderPreviewSections, clean, contactItems, Entry, getAccentColor, Header, initialsOf, ResumePage, ResumeLinksContext, ResumePhoto, Section, useResumeHighlight, useResumePhoto,
  type ContactItem, type HeaderStyle, type HeadingStyle, type ResumeContent, type ResumeLayoutSettings, type ResumeTemplateProps
} from "@/components/resume-primitives";
import type { BuilderPreviewSection } from "@/lib/types";
import { cn } from "@/lib/utils";

export type TemplateDefaults = {
  headerStyle: HeaderStyle;
  headingStyle: HeadingStyle;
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
  // Keeps the smallest option at 9 pt; smaller is hard to read in print.
  fontScale: 0.9, sectionGapScale: 0.62, paragraphGapScale: 0.55, lineHeightScale: 0.9
};
export const EXECUTIVE_DEFAULTS: TemplateDefaults = {
  headerStyle: "centered", headingStyle: "flank", columns: 1
};
export const SIDEBAR_DEFAULTS: TemplateDefaults = {
  headerStyle: "none", headingStyle: "sidebar", columns: 1, fontScale: 0.95
};
export const TIMELINE_DEFAULTS: TemplateDefaults = {
  headerStyle: "split", headingStyle: "square", columns: 1
};
export const BOLD_HEADER_DEFAULTS: TemplateDefaults = {
  headerStyle: "band", headingStyle: "bold", columns: 1
};
export const PORTRAIT_DEFAULTS: TemplateDefaults = {
  headerStyle: "portrait", headingStyle: "tint", columns: 1
};
export const HORIZON_DEFAULTS: TemplateDefaults = {
  headerStyle: "horizon", headingStyle: "serif", columns: 1
};
export const STUDIO_DEFAULTS: TemplateDefaults = {
  headerStyle: "none", headingStyle: "bar", columns: 1, fontScale: 0.95
};
export const CLARITY_DEFAULTS: TemplateDefaults = {
  headerStyle: "clarity", headingStyle: "gutter", columns: 1
};

export function pageDefaults(layout: ResumeLayoutSettings, key: string, defaults: TemplateDefaults, header: ReactNode, children: ReactNode) {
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

type SectionRenderOptions = {
  datePosition?: "left" | "right";
  inlineSkills?: "groups" | "rows" | "grid" | "tags";
  /** Draw dated sections (experience, education, projects, custom) as a connected timeline. */
  timeline?: boolean;
  /** Draws an entry in place of the shared `Entry`, for sections made of titled entries. */
  entry?: (item: BuilderPreviewSection["items"][number]) => ReactNode;
  /** Keep the section gap above the first section, for columns that start below other content. */
  leadingGap?: boolean;
};

const skillTagStyle: CSSProperties = {
  border: "1px solid #cbd5e1", borderRadius: 4, background: "#ffffff", padding: "0.1em 0.55em", fontSize: "0.92em", lineHeight: 1.4
};

function isTimelineSection(key: string) {
  return key === "experience" || key === "education" || key === "projects" || key.startsWith("custom:");
}

function renderSkills(section: BuilderPreviewSection, mode: SectionRenderOptions["inlineSkills"], accent: string) {
  if (mode === "grid") {
    return (
      <div className="resume-skills-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "0.6em 1.6em" }}>
        {section.items.map((item) => (
          <div key={item.id} style={{ minWidth: 0 }}>
            <p style={{ color: accent, fontSize: "0.82em", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase" }}>{item.title ?? "Skills"}</p>
            <p style={{ marginTop: "0.15em" }}>{item.details}</p>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="resume-skill-groups flex flex-col" style={{ gap: "0.55em" }}>
      {section.items.map((item) => (
        <div key={item.id}>
          {item.title && <p style={{ fontWeight: 700, marginBottom: "0.3em" }}>{item.title}</p>}
          <p className="resume-skill-tags" style={{ display: "flex", flexWrap: "wrap", gap: "0.35em" }}>
            {(item.tags ?? []).map((tag, index) => <span key={`${item.id}-${index}`} style={skillTagStyle}>{tag}</span>)}
          </p>
        </div>
      ))}
    </div>
  );
}

export function renderSections(
  sections: BuilderPreviewSection[],
  layout: ResumeLayoutSettings,
  headingStyle: TemplateDefaults["headingStyle"],
  options: SectionRenderOptions = {}
) {
  const accent = getAccentColor(layout.accentColor);
  return sections.map((section, sectionIndex) => (
    <Section
      key={section.key}
      title={section.title}
      sectionKey={section.key}
      accent={accent}
      variant={headingStyle}
      style={{ marginTop: sectionIndex === 0 && !options.leadingGap ? undefined : "var(--gap-section)" }}
    >
      {section.key === "skills" && (options.inlineSkills === "grid" || options.inlineSkills === "tags") ? renderSkills(section, options.inlineSkills, accent) : section.key === "skills" && options.inlineSkills === "groups" ? (
        <p className="resume-skills-inline">
          {section.items.map((item, index) => (
            <span key={item.id}>
              {index > 0 && <span aria-hidden="true"> · </span>}
              {item.title && <strong>{item.title}: </strong>}{item.details}
            </span>
          ))}
        </p>
      ) : section.items.map((item) => options.entry && section.key !== "skills" && (item.title || item.subtitle) ? <Fragment key={item.id}>{options.entry(item)}</Fragment> : (
        <Entry
          key={item.id}
          variant={options.timeline && isTimelineSection(section.key) ? "timeline" : undefined}
          datePosition={options.datePosition}
          inlineTitle={section.key === "skills" && options.inlineSkills === "rows"}
          datesOnTitle={section.key === "experience" || section.key === "education" || section.key === "projects" || section.key === "certifications" || section.key === "awards" || section.key.startsWith("custom:")}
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

export const highlightRing = "relative z-10 ring-2 ring-inset ring-teal-300";

export function ContactText({ item }: { item: ContactItem }) {
  const links = useContext(ResumeLinksContext);
  // Let a long email address wrap at the @ rather than mid-word.
  const at = item.kind === "email" ? item.text.indexOf("@") : -1;
  const text = at > 0 ? <>{item.text.slice(0, at)}<wbr />{item.text.slice(at)}</> : item.text;
  return links && item.href
    ? <a href={item.href} target="_blank" rel="noreferrer" style={{ color: "inherit", textDecoration: "none" }}>{text}</a>
    : <>{text}</>;
}

const contactIcons = { location: MapPin, phone: Phone, email: Mail, link: Link2 } as const;

export function ContactWithIcon({ item }: { item: ContactItem }) {
  const Icon = contactIcons[item.kind];
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.5em", minWidth: 0 }}>
      <Icon aria-hidden="true" style={{ width: "1.05em", height: "1.05em", flexShrink: 0 }} strokeWidth={1.8} />
      <span style={{ minWidth: 0, overflowWrap: "break-word" }}><ContactText item={item} /></span>
    </span>
  );
}

function ExecutiveHeader({ content, layout }: { content: ResumeContent; layout: ResumeLayoutSettings }) {
  const highlighted = useResumeHighlight("heading");
  const accent = getAccentColor(layout.accentColor);
  const name = clean(content.contact.name);
  const headline = clean(content.contact.headline);
  const contacts = contactItems(content.contact);
  return (
    <header className={cn("resume-header resume-header-centered", highlighted && highlightRing)} id="builder-preview-section-heading" data-template-header="executive" style={{ textAlign: "center", marginBottom: 8 }}>
      {name && <h2 style={{ color: accent, fontSize: "2.7em", fontWeight: 600, letterSpacing: "0.05em", lineHeight: 1.1 }}>{name}</h2>}
      {headline && <p style={{ marginTop: "0.35em", color: "#334155", fontSize: "0.95em", letterSpacing: "0.2em", textTransform: "uppercase" }}>{headline}</p>}
      {contacts.length > 0 && (
        <p className="resume-contact" style={{ marginTop: "0.6em", color: "#475569", fontSize: "0.92em" }}>
          {contacts.map((item, index) => <Fragment key={`${item.kind}-${index}`}>{index > 0 && <span aria-hidden="true">{"  ·  "}</span>}<ContactText item={item} /></Fragment>)}
        </p>
      )}
      <div aria-hidden="true" style={{ marginTop: "0.9em", height: 3, borderTop: `1px solid ${accent}`, borderBottom: `1px solid ${accent}` }} />
    </header>
  );
}

export function ExecutiveTemplate({ content, layout }: ResumeTemplateProps) {
  const key = "executive";
  const sections = buildBuilderPreviewSections(content, layout.sectionOrder);
  return pageDefaults(layout, key, EXECUTIVE_DEFAULTS,
    <ExecutiveHeader content={content} layout={layout} />,
    renderSections(sections, layout, EXECUTIVE_DEFAULTS.headingStyle, { datePosition: "right", inlineSkills: "groups" }));
}

function TimelineHeader({ content, layout }: { content: ResumeContent; layout: ResumeLayoutSettings }) {
  const highlighted = useResumeHighlight("heading");
  const accent = getAccentColor(layout.accentColor);
  const name = clean(content.contact.name);
  const headline = clean(content.contact.headline);
  const contacts = contactItems(content.contact);
  return (
    <header className={cn("resume-header resume-header-split", highlighted && highlightRing)} id="builder-preview-section-heading" data-template-header="timeline" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "1.5em", paddingBottom: "0.9em", borderBottom: "1px solid #cbd5e1", marginBottom: 8 }}>
      <div style={{ minWidth: 0 }}>
        {name && <h2 style={{ color: "#0f172a", fontSize: "2.6em", fontWeight: 700, letterSpacing: "-0.015em", lineHeight: 1.05 }}>{name}</h2>}
        {headline && <p style={{ marginTop: "0.3em", color: accent, fontSize: "1.15em", fontWeight: 600 }}>{headline}</p>}
      </div>
      {contacts.length > 0 && (
        <div className="resume-contact" style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "0.1em", maxWidth: "45%", flexShrink: 0, color: "#475569", fontSize: "0.9em", textAlign: "right" }}>
          {contacts.map((item, index) => <span key={`${item.kind}-${index}`} style={{ overflowWrap: "anywhere" }}><ContactText item={item} /></span>)}
        </div>
      )}
    </header>
  );
}

export function TimelineTemplate({ content, layout }: ResumeTemplateProps) {
  const key = "timeline";
  const sections = buildBuilderPreviewSections(content, layout.sectionOrder);
  return pageDefaults(layout, key, TIMELINE_DEFAULTS,
    <TimelineHeader content={content} layout={layout} />,
    renderSections(sections, layout, TIMELINE_DEFAULTS.headingStyle, { datePosition: "right", inlineSkills: "grid", timeline: true }));
}

function BoldHeaderBand({ content, layout }: { content: ResumeContent; layout: ResumeLayoutSettings }) {
  const highlighted = useResumeHighlight("heading");
  const accent = getAccentColor(layout.accentColor);
  const photo = useResumePhoto(layout);
  const name = clean(content.contact.name);
  const headline = clean(content.contact.headline);
  const contacts = contactItems(content.contact);
  return (
    <header className={cn("resume-header resume-header-band", highlighted && highlightRing)} id="builder-preview-section-heading" data-template-header="bold_header" style={{ display: "flex", alignItems: "center", gap: "1.6em", background: accent, color: "#ffffff", borderRadius: 4, padding: "1.6em 1.8em 1.4em", marginBottom: 10 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        {name && <h2 style={{ fontSize: "2.9em", fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.05 }}>{name}</h2>}
        {headline && <p style={{ marginTop: "0.35em", fontSize: "1.2em", fontWeight: 600, opacity: 0.9 }}>{headline}</p>}
        {contacts.length > 0 && (
          <div className="resume-contact" style={{ display: "flex", flexWrap: "wrap", gap: "0.4em 1.4em", marginTop: "1em", fontSize: "0.92em", opacity: 0.92 }}>
            {contacts.map((item, index) => <ContactWithIcon key={`${item.kind}-${index}`} item={item} />)}
          </div>
        )}
      </div>
      {photo && <ResumePhoto src={photo} size="7em" style={{ border: "3px solid rgba(255, 255, 255, 0.85)" }} />}
    </header>
  );
}

export function BoldHeaderTemplate({ content, layout }: ResumeTemplateProps) {
  const key = "bold_header";
  const sections = buildBuilderPreviewSections(content, layout.sectionOrder);
  return pageDefaults(layout, key, BOLD_HEADER_DEFAULTS,
    <BoldHeaderBand content={content} layout={layout} />,
    renderSections(sections, layout, BOLD_HEADER_DEFAULTS.headingStyle, { datePosition: "right", inlineSkills: "tags" }));
}

export const sidebarSectionKeys = new Set(["skills", "languages", "certifications"]);
const proficiencyLabels: Record<ResumeContent["languages"][number]["proficiency"], string> = {
  native: "Native", fluent: "Fluent", professional: "Professional", conversational: "Conversational", basic: "Basic"
};

export function SidebarSections({ content, sections, accent, leadingGap = true }: { content: ResumeContent; sections: BuilderPreviewSection[]; accent: string; leadingGap?: boolean }) {
  return sections.map((section, index) => (
    <Section key={section.key} title={section.title} sectionKey={section.key} accent={accent} variant="sidebar" style={{ marginTop: index === 0 && !leadingGap ? 0 : "var(--gap-section)" }}>
      {section.key === "skills" ? renderSkills(section, "tags", accent)
        : section.key === "languages" ? content.languages.filter((entry) => clean(entry.language)).map((entry) => (
          <p key={entry.id} style={{ display: "flex", justifyContent: "space-between", gap: "0.8em" }}>
            <span style={{ fontWeight: 600 }}>{entry.language}</span>
            <span style={{ color: "var(--muted)" }}>{proficiencyLabels[entry.proficiency]}</span>
          </p>
        ))
        : section.items.map((item) => (
          <div key={item.id} className="resume-entry" style={{ breakInside: "avoid" }}>
            {item.title && <p style={{ fontWeight: 700 }}>{item.title}</p>}
            {item.subtitle && <p style={{ color: "var(--muted)" }}>{item.subtitle}</p>}
            {item.meta && <p style={{ color: "var(--muted)", fontSize: "0.92em" }}>{item.meta}</p>}
          </div>
        ))}
    </Section>
  ));
}

function SidebarTemplateBody({ content, layout }: ResumeTemplateProps) {
  const highlighted = useResumeHighlight("heading");
  const accent = getAccentColor(layout.accentColor);
  const sections = buildBuilderPreviewSections(content, layout.sectionOrder);
  const asideSections = sections.filter((section) => sidebarSectionKeys.has(section.key));
  const mainSections = sections.filter((section) => !sidebarSectionKeys.has(section.key));
  const name = clean(content.contact.name);
  const headline = clean(content.contact.headline);
  const initials = initialsOf(content.contact.name);
  const photo = useResumePhoto(layout);
  const contacts = contactItems(content.contact);
  return (
    <div className="resume-sidebar-layout" style={{ display: "grid", gridTemplateColumns: "32% minmax(0, 1fr)", columnGap: "7mm", alignItems: "stretch" }}>
      <aside data-flow-aside="" className="resume-sidebar" style={{ minWidth: 0, borderRadius: 6, padding: "6mm 5mm", background: `color-mix(in srgb, ${accent} 8%, white)`, overflowWrap: "break-word" }}>
        {photo ? <ResumePhoto src={photo} size="8em" style={{ border: `3px solid ${accent}` }} /> : initials && (
          <div aria-hidden="true" style={{ width: "3.3em", height: "3.3em", borderRadius: "50%", background: accent, color: "#ffffff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.6em", fontWeight: 700, letterSpacing: "0.04em" }}>{initials}</div>
        )}
        {contacts.length > 0 && (
          <div className="resume-contact" style={{ marginTop: photo || initials ? "var(--gap-section)" : undefined }}>
            <p style={{ color: accent, fontSize: "0.92em", fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", paddingBottom: "0.25rem" }}>Contact</p>
            <div className="mt-2 flex flex-col" style={{ gap: "0.45em" }}>
              {contacts.map((item, index) => <ContactWithIcon key={`${item.kind}-${index}`} item={item} />)}
            </div>
          </div>
        )}
        <SidebarSections content={content} sections={asideSections} accent={accent} />
      </aside>
      <div data-flow-main="" style={{ minWidth: 0, display: "flex", flexDirection: "column" }}>
        <header className={cn("resume-header resume-header-sidebar", highlighted && highlightRing)} id="builder-preview-section-heading" data-template-header="sidebar" style={{ paddingTop: "1mm" }}>
          {name && <h2 style={{ color: "#0f172a", fontSize: "2.5em", fontWeight: 700, letterSpacing: "-0.01em", lineHeight: 1.05 }}>{name}</h2>}
          {headline && <p style={{ marginTop: "0.3em", color: accent, fontSize: "1.2em", fontWeight: 600 }}>{headline}</p>}
        </header>
        {renderSections(mainSections, layout, SIDEBAR_DEFAULTS.headingStyle, { datePosition: "right", leadingGap: true })}
      </div>
    </div>
  );
}

export function SidebarTemplate({ content, layout }: ResumeTemplateProps) {
  return pageDefaults(layout, "sidebar", SIDEBAR_DEFAULTS, null, <SidebarTemplateBody content={content} layout={layout} />);
}

function PortraitHeader({ content, layout }: { content: ResumeContent; layout: ResumeLayoutSettings }) {
  const highlighted = useResumeHighlight("heading");
  const accent = getAccentColor(layout.accentColor);
  const photo = useResumePhoto(layout);
  const name = clean(content.contact.name);
  const headline = clean(content.contact.headline);
  const contacts = contactItems(content.contact);
  return (
    <header className={cn("resume-header resume-header-portrait", highlighted && highlightRing)} id="builder-preview-section-heading" data-template-header="portrait" style={{ display: "flex", alignItems: "center", gap: "1.5em", paddingBottom: "1em", borderBottom: `2px solid ${accent}`, marginBottom: 8 }}>
      {photo && <ResumePhoto src={photo} size="6.8em" style={{ border: `3px solid color-mix(in srgb, ${accent} 28%, white)` }} />}
      <div style={{ flex: 1, minWidth: 0 }}>
        {name && <h2 style={{ color: "#0f172a", fontSize: "2.5em", fontWeight: 700, letterSpacing: "-0.015em", lineHeight: 1.08 }}>{name}</h2>}
        {headline && <p style={{ marginTop: "0.25em", color: accent, fontSize: "1.15em", fontWeight: 600 }}>{headline}</p>}
        {contacts.length > 0 && (
          <div className="resume-contact" style={{ display: "flex", flexWrap: "wrap", gap: "0.3em 1.2em", marginTop: "0.75em", color: "#475569", fontSize: "0.9em" }}>
            {contacts.map((item, index) => <ContactWithIcon key={`${item.kind}-${index}`} item={item} />)}
          </div>
        )}
      </div>
    </header>
  );
}

export function PortraitTemplate({ content, layout }: ResumeTemplateProps) {
  const sections = buildBuilderPreviewSections(content, layout.sectionOrder);
  return pageDefaults(layout, "portrait", PORTRAIT_DEFAULTS,
    <PortraitHeader content={content} layout={layout} />,
    renderSections(sections, layout, PORTRAIT_DEFAULTS.headingStyle, { datePosition: "right", inlineSkills: "tags" }));
}

function HorizonHeader({ content, layout }: { content: ResumeContent; layout: ResumeLayoutSettings }) {
  const highlighted = useResumeHighlight("heading");
  const accent = getAccentColor(layout.accentColor);
  const photo = useResumePhoto(layout);
  const name = clean(content.contact.name);
  const headline = clean(content.contact.headline);
  const contacts = contactItems(content.contact);
  return (
    <header className={cn("resume-header resume-header-horizon", highlighted && highlightRing)} id="builder-preview-section-heading" data-template-header="horizon" style={{ marginBottom: 8 }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "1.6em" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          {name && <h2 style={{ color: "#0f172a", fontSize: "2.6em", fontWeight: 600, letterSpacing: "0.01em", lineHeight: 1.1 }}>{name}</h2>}
          {headline && <p style={{ marginTop: "0.3em", color: accent, fontSize: "1.12em", fontStyle: "italic" }}>{headline}</p>}
          {contacts.length > 0 && (
            <p className="resume-contact" style={{ marginTop: "0.7em", color: "#475569", fontSize: "0.92em" }}>
              {contacts.map((item, index) => <Fragment key={`${item.kind}-${index}`}>{index > 0 && <span aria-hidden="true">{"  ·  "}</span>}<ContactText item={item} /></Fragment>)}
            </p>
          )}
        </div>
        {photo && <ResumePhoto src={photo} size="6.4em" shape="square" style={{ border: "1px solid #cbd5e1", padding: 3, background: "#ffffff" }} />}
      </div>
      <div aria-hidden="true" style={{ marginTop: "0.9em", height: 4, borderTop: `2px solid ${accent}`, borderBottom: `1px solid ${accent}` }} />
    </header>
  );
}

export function HorizonTemplate({ content, layout }: ResumeTemplateProps) {
  const sections = buildBuilderPreviewSections(content, layout.sectionOrder);
  return pageDefaults(layout, "horizon", HORIZON_DEFAULTS,
    <HorizonHeader content={content} layout={layout} />,
    renderSections(sections, layout, HORIZON_DEFAULTS.headingStyle, { datePosition: "right", inlineSkills: "groups" }));
}

const studioAsideKeys = new Set(["skills", "languages", "certifications"]);
const studioTagStyle: CSSProperties = {
  border: "1px solid rgba(255, 255, 255, 0.5)", borderRadius: 4, padding: "0.1em 0.55em", fontSize: "0.92em", lineHeight: 1.4
};

/** Skills, languages and certifications in white on the Studio template's colored column. */
function StudioAsideSections({ content, sections }: { content: ResumeContent; sections: BuilderPreviewSection[] }) {
  return sections.map((section) => (
    <Section key={section.key} title={section.title} sectionKey={section.key} accent="#ffffff" variant="sidebar" style={{ marginTop: "var(--gap-section)" }}>
      {section.key === "skills" ? section.items.map((item) => (
        <div key={item.id}>
          {item.title && <p style={{ fontWeight: 700, marginBottom: "0.3em" }}>{item.title}</p>}
          <p className="resume-skill-tags" style={{ display: "flex", flexWrap: "wrap", gap: "0.35em" }}>
            {(item.tags ?? []).map((tag, index) => <span key={`${item.id}-${index}`} style={studioTagStyle}>{tag}</span>)}
          </p>
        </div>
      )) : section.key === "languages" ? content.languages.filter((entry) => clean(entry.language)).map((entry) => (
        <p key={entry.id} style={{ display: "flex", justifyContent: "space-between", gap: "0.8em" }}>
          <span style={{ fontWeight: 600 }}>{entry.language}</span>
          <span style={{ color: "var(--muted)" }}>{proficiencyLabels[entry.proficiency]}</span>
        </p>
      )) : section.items.map((item) => (
        <div key={item.id} className="resume-entry" style={{ breakInside: "avoid" }}>
          {item.title && <p style={{ fontWeight: 700 }}>{item.title}</p>}
          {item.subtitle && <p style={{ color: "var(--muted)" }}>{item.subtitle}</p>}
          {item.meta && <p style={{ color: "var(--muted)", fontSize: "0.92em" }}>{item.meta}</p>}
        </div>
      ))}
    </Section>
  ));
}

function StudioTemplateBody({ content, layout }: ResumeTemplateProps) {
  const highlighted = useResumeHighlight("heading");
  const accent = getAccentColor(layout.accentColor);
  const photo = useResumePhoto(layout);
  const sections = buildBuilderPreviewSections(content, layout.sectionOrder);
  const asideSections = sections.filter((section) => studioAsideKeys.has(section.key));
  const mainSections = sections.filter((section) => !studioAsideKeys.has(section.key));
  const name = clean(content.contact.name);
  const headline = clean(content.contact.headline);
  const initials = initialsOf(content.contact.name);
  const contacts = contactItems(content.contact);
  const asideStyle = { minWidth: 0, borderRadius: 6, padding: "7mm 5mm", background: accent, color: "#ffffff", overflowWrap: "break-word", "--muted": "rgba(255, 255, 255, 0.78)" } as CSSProperties;
  return (
    <div className="resume-studio-layout" style={{ display: "grid", gridTemplateColumns: "34% minmax(0, 1fr)", columnGap: "7mm", alignItems: "stretch" }}>
      <aside data-flow-aside="" className="resume-studio-aside" style={asideStyle}>
        <header className={cn("resume-header resume-header-studio", highlighted && highlightRing)} id="builder-preview-section-heading" data-template-header="studio" style={{ textAlign: "center" }}>
          {photo
            ? <ResumePhoto src={photo} size="8.5em" style={{ margin: "0 auto", border: "3px solid rgba(255, 255, 255, 0.9)" }} />
            : initials && <div aria-hidden="true" style={{ width: "3.3em", height: "3.3em", margin: "0 auto", borderRadius: "50%", background: "#ffffff", color: accent, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.6em", fontWeight: 700, letterSpacing: "0.04em" }}>{initials}</div>}
          {name && <h2 style={{ marginTop: photo || initials ? "0.6em" : undefined, fontSize: "1.9em", fontWeight: 700, lineHeight: 1.1 }}>{name}</h2>}
          {headline && <p style={{ marginTop: "0.4em", fontSize: "0.95em", fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--muted)" }}>{headline}</p>}
        </header>
        {contacts.length > 0 && (
          <div className="resume-contact" style={{ marginTop: "var(--gap-section)" }}>
            <p style={{ fontSize: "0.92em", fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", paddingBottom: "0.25rem" }}>Contact</p>
            <div className="mt-2 flex flex-col" style={{ gap: "0.45em" }}>
              {contacts.map((item, index) => <ContactWithIcon key={`${item.kind}-${index}`} item={item} />)}
            </div>
          </div>
        )}
        <StudioAsideSections content={content} sections={asideSections} />
      </aside>
      <div data-flow-main="" style={{ minWidth: 0, display: "flex", flexDirection: "column", paddingTop: "2mm" }}>
        {renderSections(mainSections, layout, STUDIO_DEFAULTS.headingStyle, { datePosition: "right" })}
      </div>
    </div>
  );
}

export function StudioTemplate({ content, layout }: ResumeTemplateProps) {
  return pageDefaults(layout, "studio", STUDIO_DEFAULTS, null, <StudioTemplateBody content={content} layout={layout} />);
}

function ClarityHeader({ content, layout }: { content: ResumeContent; layout: ResumeLayoutSettings }) {
  const highlighted = useResumeHighlight("heading");
  const accent = getAccentColor(layout.accentColor);
  const name = clean(content.contact.name);
  const headline = clean(content.contact.headline);
  const contacts = contactItems(content.contact);
  return (
    <header className={cn("resume-header resume-header-clarity", highlighted && highlightRing)} id="builder-preview-section-heading" data-template-header="clarity" style={{ paddingBottom: "1em", borderBottom: "1px solid #e2e8f0", marginBottom: 8 }}>
      {name && <h2 style={{ color: "#0f172a", fontSize: "2.5em", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1.1 }}>{name}</h2>}
      {headline && <p style={{ marginTop: "0.35em", color: accent, fontSize: "0.95em", fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase" }}>{headline}</p>}
      {contacts.length > 0 && (
        <p className="resume-contact" style={{ marginTop: "0.7em", color: "#475569", fontSize: "0.9em" }}>
          {contacts.map((item, index) => <Fragment key={`${item.kind}-${index}`}>{index > 0 && <span aria-hidden="true" style={{ color: "#94a3b8" }}>{"  /  "}</span>}<ContactText item={item} /></Fragment>)}
        </p>
      )}
    </header>
  );
}

export function ClarityTemplate({ content, layout }: ResumeTemplateProps) {
  const sections = buildBuilderPreviewSections(content, layout.sectionOrder);
  return pageDefaults(layout, "clarity", CLARITY_DEFAULTS,
    <ClarityHeader content={content} layout={layout} />,
    renderSections(sections, layout, CLARITY_DEFAULTS.headingStyle, { datePosition: "right", inlineSkills: "groups" }));
}
