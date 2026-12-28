import { Fragment, type CSSProperties, type ReactNode } from "react";
import { buildBuilderPreviewSections, clean, contactItems, getAccentColor, joinParts, ResumePhoto, useResumeHighlight, useResumePhoto, type ContactItem, type ResumeTemplateProps } from "@/components/resume-primitives";
import { ContactText, ContactWithIcon, highlightRing, pageDefaults, renderSections, SidebarSections, sidebarSectionKeys, type TemplateDefaults } from "@/components/resume-templates";
import type { BuilderPreviewSection } from "@/lib/types";
import { cn } from "@/lib/utils";

export const SCHOLAR_DEFAULTS: TemplateDefaults = { headerStyle: "scholar", headingStyle: "centered", columns: 1 };
export const ENGINEER_DEFAULTS: TemplateDefaults = { headerStyle: "engineer", headingStyle: "small-caps-rule", columns: 1, fontScale: 0.95, sectionGapScale: 0.75, paragraphGapScale: 0.8, lineHeightScale: 0.94 };
export const SPOTLIGHT_DEFAULTS: TemplateDefaults = { headerStyle: "spotlight", headingStyle: "topline", columns: 1 };
export const MARKER_DEFAULTS: TemplateDefaults = { headerStyle: "marker", headingStyle: "marker", columns: 1 };
export const BROADSHEET_DEFAULTS: TemplateDefaults = { headerStyle: "broadsheet", headingStyle: "heavy", columns: 1 };
export const SALON_DEFAULTS: TemplateDefaults = { headerStyle: "salon", headingStyle: "salon", columns: 1 };
export const HARBOR_DEFAULTS: TemplateDefaults = { headerStyle: "harbor", headingStyle: "caps", columns: 1, fontScale: 0.95 };
export const FRAME_DEFAULTS: TemplateDefaults = { headerStyle: "frame", headingStyle: "edge", columns: 1 };

type Item = BuilderPreviewSection["items"][number];

function useHeading({ content, layout }: ResumeTemplateProps) {
  return {
    accent: getAccentColor(layout.accentColor),
    photo: useResumePhoto(layout),
    name: clean(content.contact.name),
    headline: clean(content.contact.headline),
    contacts: contactItems(content.contact)
  };
}

function TemplateHeader({ template, style, children }: { template: string; style?: CSSProperties; children: ReactNode }) {
  const highlighted = useResumeHighlight("heading");
  return <header className={cn(`resume-header resume-header-${template}`, highlighted && highlightRing)} id="builder-preview-section-heading" data-template-header={template} style={{ marginBottom: 8, ...style }}>{children}</header>;
}

function ContactLine({ contacts, separator, style }: { contacts: ContactItem[]; separator: string; style?: CSSProperties }) {
  if (!contacts.length) return null;
  return (
    <p className="resume-contact" style={{ color: "#475569", fontSize: "0.92em", ...style }}>
      {contacts.map((item, index) => <Fragment key={`${item.kind}-${index}`}>{index > 0 && <span aria-hidden="true">{`  ${separator}  `}</span>}<ContactText item={item} /></Fragment>)}
    </p>
  );
}

function ContactIcons({ contacts, style }: { contacts: ContactItem[]; style?: CSSProperties }) {
  if (!contacts.length) return null;
  return <div className="resume-contact" style={{ display: "flex", flexWrap: "wrap", gap: "0.3em 1.3em", color: "#475569", fontSize: "0.92em", ...style }}>{contacts.map((item, index) => <ContactWithIcon key={`${item.kind}-${index}`} item={item} />)}</div>;
}

/** Two short texts on one line, the second at the right edge. It is a little smaller and higher, like the dates in `Entry`, so simple PDF readers keep the two apart. */
function Row({ left, right, style }: { left?: ReactNode; right?: ReactNode; style?: CSSProperties }) {
  if (!left && !right) return null;
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "1.2em", ...style }}>
      <p style={{ minWidth: 0 }}>{left}</p>
      {right && <p style={{ maxWidth: "62%", flexShrink: 0, fontSize: "0.95em", textAlign: "right", overflowWrap: "anywhere" }}>{right}</p>}
    </div>
  );
}

/** An entry whose heading lines come from the template. The bullets stay a direct child, which the page-break guide relies on. */
function EntryShell({ item, technologies = true, children }: { item: Item; technologies?: boolean; children: ReactNode }) {
  return (
    <article className="resume-entry break-inside-avoid" style={{ breakInside: "avoid", pageBreakInside: "avoid" }}>
      {children}
      {item.details && <p className="resume-entry-details" style={{ marginTop: "0.2em" }}>{item.details}</p>}
      {technologies && !!item.technologies?.length && <p className="resume-entry-technologies" style={{ marginTop: "0.2em", color: "var(--muted)", fontSize: "0.95em" }}>Technologies: {item.technologies.join(", ")}</p>}
      {!!item.bullets?.length && <ul className="resume-bullets list-disc space-y-0.5 pl-4" style={{ marginTop: "var(--gap-para)" }}>{item.bullets.map((bullet, index) => <li key={index} style={{ orphans: 2, widows: 2 }}>{bullet}</li>)}</ul>}
    </article>
  );
}

const muted: CSSProperties = { color: "var(--muted)" };
/** The role or degree, with the field of study when there is one. */
const roleOf = (item: Item) => joinParts([item.title, item.field], ", ");

/** Employer or school first, as academic and government resumes usually have it. */
function OrganizationFirstEntry({ item }: { item: Item }) {
  const role = roleOf(item);
  if (!item.org || !role) return <EntryShell item={item}><Row left={<><strong>{item.org ?? role}</strong>{!item.org && item.subtitle && <span style={muted}>, {item.subtitle}</span>}</>} right={item.meta} /></EntryShell>;
  return <EntryShell item={item}><Row left={<strong>{item.org}</strong>} right={item.place} /><Row left={<em>{role}</em>} right={item.meta} /></EntryShell>;
}

/** Two tight lines: title and dates, then employer and place. Technologies follow a project's name. */
function TwoLineEntry({ item }: { item: Item }) {
  const listed = !item.org && !!item.technologies?.length;
  return (
    <EntryShell item={item} technologies={!listed}>
      <Row left={<><strong>{roleOf(item) ?? item.subtitle}</strong>{listed && <span style={muted}> | <em>{item.technologies!.join(", ")}</em></span>}</>} right={item.meta} />
      {roleOf(item) && <Row left={(item.org ?? item.subtitle) && <em>{item.org ?? item.subtitle}</em>} right={item.org && item.place && <em>{item.place}</em>} style={muted} />}
    </EntryShell>
  );
}

/** Title in the accent color and employer on one line, with dates and place under them. */
function OneLineEntry({ item, accent }: { item: Item; accent: string }) {
  const role = roleOf(item);
  const org = item.org ?? item.subtitle;
  return (
    <EntryShell item={item}>
      <p style={{ fontSize: "1.05em" }}>{role && <strong style={{ color: accent }}>{role}</strong>}{role && org && <span style={muted}>{" | "}</span>}{org && <span style={{ fontWeight: 600 }}>{org}</span>}</p>
      {(item.meta || (item.org && item.place)) && <p style={{ ...muted, fontSize: "0.92em" }}>{joinParts([item.meta, item.org && item.place], ", ")}</p>}
    </EntryShell>
  );
}

export function ScholarTemplate({ content, layout }: ResumeTemplateProps) {
  const { accent, name, headline, contacts } = useHeading({ content, layout });
  return pageDefaults(layout, "scholar", SCHOLAR_DEFAULTS,
    <TemplateHeader template="scholar" style={{ textAlign: "center", marginBottom: 16 }}>
      {name && <h2 style={{ color: accent, fontSize: "2.2em", fontWeight: 700, lineHeight: 1.15 }}>{name}</h2>}
      {headline && <p style={{ marginTop: "0.2em", fontSize: "1.08em" }}>{headline}</p>}
      <ContactLine contacts={contacts} separator="|" style={{ marginTop: "0.45em" }} />
    </TemplateHeader>,
    renderSections(buildBuilderPreviewSections(content, layout.sectionOrder), layout, SCHOLAR_DEFAULTS.headingStyle, { inlineSkills: "rows", entry: (item) => <OrganizationFirstEntry item={item} /> }));
}

export function EngineerTemplate({ content, layout }: ResumeTemplateProps) {
  const { name, headline, contacts } = useHeading({ content, layout });
  return pageDefaults(layout, "engineer", ENGINEER_DEFAULTS,
    <TemplateHeader template="engineer" style={{ textAlign: "center", marginBottom: 6 }}>
      {name && <h2 style={{ color: "#0f172a", fontSize: "2.5em", fontWeight: 700, fontVariant: "small-caps", lineHeight: 1.1 }}>{name}</h2>}
      {headline && <p style={{ fontSize: "1.05em" }}>{headline}</p>}
      <ContactLine contacts={contacts} separator="|" style={{ marginTop: "0.2em" }} />
    </TemplateHeader>,
    renderSections(buildBuilderPreviewSections(content, layout.sectionOrder), layout, ENGINEER_DEFAULTS.headingStyle, { inlineSkills: "rows", entry: (item) => <TwoLineEntry item={item} /> }));
}

export function SpotlightTemplate({ content, layout }: ResumeTemplateProps) {
  const { accent, name, headline, contacts } = useHeading({ content, layout });
  return pageDefaults(layout, "spotlight", SPOTLIGHT_DEFAULTS,
    <TemplateHeader template="spotlight" style={{ marginBottom: 12 }}>
      {name && <h2 style={{ color: accent, fontSize: "2.5em", fontWeight: 700, letterSpacing: "-0.015em", lineHeight: 1.1 }}>{name}</h2>}
      {headline && <p style={{ marginTop: "0.15em", fontSize: "1.15em" }}>{headline}</p>}
      <ContactIcons contacts={contacts} style={{ marginTop: "0.6em" }} />
    </TemplateHeader>,
    renderSections(buildBuilderPreviewSections(content, layout.sectionOrder), layout, SPOTLIGHT_DEFAULTS.headingStyle, { inlineSkills: "rows", leadingGap: true, entry: (item) => <OneLineEntry item={item} accent={accent} /> }));
}

export function MarkerTemplate({ content, layout }: ResumeTemplateProps) {
  const { accent, name, headline, contacts } = useHeading({ content, layout });
  return pageDefaults(layout, "marker", MARKER_DEFAULTS,
    <TemplateHeader template="marker" style={{ marginBottom: 20 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "0 0.9em" }}>
        {name && <h2 style={{ color: "#0f172a", fontSize: "2.7em", fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.1 }}>{name}</h2>}
        {headline && <p style={{ color: accent, fontSize: "1.2em", fontWeight: 600 }}>{headline}</p>}
      </div>
      <ContactLine contacts={contacts} separator="·" style={{ marginTop: "0.5em" }} />
    </TemplateHeader>,
    renderSections(buildBuilderPreviewSections(content, layout.sectionOrder), layout, MARKER_DEFAULTS.headingStyle, { inlineSkills: "rows" }));
}

export function BroadsheetTemplate({ content, layout }: ResumeTemplateProps) {
  const { accent, name, headline, contacts } = useHeading({ content, layout });
  return pageDefaults(layout, "broadsheet", BROADSHEET_DEFAULTS,
    <TemplateHeader template="broadsheet" style={{ marginBottom: 16 }}>
      {name && <h2 style={{ color: "#0f172a", fontSize: "3.9em", fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1 }}>{name}</h2>}
      {headline && <p style={{ marginTop: "0.35em", color: accent, fontSize: "1.35em", fontStyle: "italic" }}>{headline}</p>}
      <ContactLine contacts={contacts} separator="·" style={{ marginTop: "0.7em" }} />
    </TemplateHeader>,
    renderSections(buildBuilderPreviewSections(content, layout.sectionOrder), layout, BROADSHEET_DEFAULTS.headingStyle, { inlineSkills: "grid" }));
}

export function SalonTemplate({ content, layout }: ResumeTemplateProps) {
  const { accent, photo, name, headline, contacts } = useHeading({ content, layout });
  return pageDefaults(layout, "salon", SALON_DEFAULTS,
    <TemplateHeader template="salon" style={{ textAlign: "center", marginBottom: 16 }}>
      {photo && <ResumePhoto src={photo} size="7.4em" style={{ margin: "0 auto 1em" }} />}
      {name && <h2 style={{ color: "#0f172a", fontSize: "2.4em", fontWeight: 400, letterSpacing: "0.14em", lineHeight: 1.15, textTransform: "uppercase" }}>{name}</h2>}
      {headline && <p style={{ marginTop: "0.4em", color: accent, fontSize: "1.1em", fontWeight: 600 }}>{headline}</p>}
      <ContactIcons contacts={contacts} style={{ justifyContent: "center", marginTop: "0.8em" }} />
    </TemplateHeader>,
    renderSections(buildBuilderPreviewSections(content, layout.sectionOrder), layout, SALON_DEFAULTS.headingStyle, { inlineSkills: "groups" }));
}

export function HarborTemplate({ content, layout }: ResumeTemplateProps) {
  const { accent, photo, name, headline, contacts } = useHeading({ content, layout });
  const sections = buildBuilderPreviewSections(content, layout.sectionOrder);
  const side = sections.filter((section) => sidebarSectionKeys.has(section.key));
  const main = sections.filter((section) => !sidebarSectionKeys.has(section.key));
  return pageDefaults(layout, "harbor", HARBOR_DEFAULTS,
    <TemplateHeader template="harbor" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "1.6em", marginBottom: 18 }}>
      <div style={{ minWidth: 0 }}>
        {name && <h2 style={{ color: "#0f172a", fontSize: "2.9em", fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.05 }}>{name}</h2>}
        {headline && <p style={{ marginTop: "0.25em", color: accent, fontSize: "1.25em", fontWeight: 600 }}>{headline}</p>}
        <ContactIcons contacts={contacts} style={{ marginTop: "0.8em" }} />
      </div>
      {photo && <ResumePhoto src={photo} size="7.4em" />}
    </TemplateHeader>,
    <div style={{ display: "grid", gridTemplateColumns: side.length ? "minmax(0, 1fr) 30%" : "minmax(0, 1fr)", columnGap: "7mm" }}>
      <div data-flow-main="" style={{ minWidth: 0, display: "flex", flexDirection: "column" }}>{renderSections(main, layout, HARBOR_DEFAULTS.headingStyle)}</div>
      {side.length > 0 && <aside data-flow-aside="" style={{ minWidth: 0, borderLeft: "1px solid #cbd5e1", paddingLeft: "6mm", overflowWrap: "break-word" }}><SidebarSections content={content} sections={side} accent={accent} leadingGap={false} /></aside>}
    </div>);
}

const contactLabels = { location: "Location", phone: "Phone", email: "Email", link: "Link" } as const;

export function FrameTemplate({ content, layout }: ResumeTemplateProps) {
  const { accent, photo, name, headline, contacts } = useHeading({ content, layout });
  return pageDefaults(layout, "frame", FRAME_DEFAULTS,
    <TemplateHeader template="frame" style={{ marginBottom: 14 }}>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: "1.6em" }}>
        <div style={{ minWidth: 0 }}>
          {name && <h2 style={{ color: "#0f172a", fontSize: "2.7em", fontWeight: 700, letterSpacing: "-0.015em", lineHeight: 1.08 }}>{name}</h2>}
          {headline && <p style={{ marginTop: "0.25em", color: accent, fontSize: "1.2em" }}>{headline}</p>}
        </div>
        {photo && <ResumePhoto src={photo} size="7em" shape="square" />}
      </div>
      {contacts.length > 0 && (
        <div className="resume-contact" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "0.6em 1.6em", marginTop: "1em", padding: "0.8em 0", borderTop: `2px solid ${accent}`, borderBottom: "1px solid #cbd5e1" }}>
          {contacts.map((item, index) => <p key={`${item.kind}-${index}`} style={{ overflowWrap: "break-word" }}><span style={{ display: "block", color: "var(--muted)", fontSize: "0.82em" }}>{item.label ?? contactLabels[item.kind]}</span><ContactText item={item} /></p>)}
        </div>
      )}
    </TemplateHeader>,
    renderSections(buildBuilderPreviewSections(content, layout.sectionOrder), layout, FRAME_DEFAULTS.headingStyle, { inlineSkills: "grid" }));
}
