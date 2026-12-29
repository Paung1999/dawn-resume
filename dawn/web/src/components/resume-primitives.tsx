import { createContext, useContext, type CSSProperties, type ReactNode } from "react";
import { DEFAULT_PAGE_MARGIN, type BuilderContent, type BuilderLayout, type BuilderPreviewSection } from "@/lib/types";
import { getFontDef } from "@/lib/font-registry";
import "@/lib/resume-fonts";
import { cn } from "@/lib/utils";

export type ResumeContent = BuilderContent;
export type ResumeLayoutSettings = BuilderLayout;
export type ResumeTemplateProps = { content: ResumeContent; layout: ResumeLayoutSettings };

const accentColors: Record<string, string> = {
  slate: "#475569", teal: "#0f766e", navy: "#0f172a", burgundy: "#881337", forest: "#166534"
};

/** Body text size in points for each font size option, before a template's own fontScale. Resume guides recommend 10–12 pt. */
export const densityFontSizes: Record<BuilderLayout["densityKey"], number> = {
  compact: 10, comfortable: 10.5, airy: 11.5
};

export function clean(value: string | undefined) {
  const normalized = value?.trim();
  return normalized || undefined;
}

export function joinParts(parts: Array<string | undefined>, separator = " · ") {
  return parts.map(clean).filter((part): part is string => Boolean(part)).join(separator) || undefined;
}

export function getAccentColor(accent: BuilderLayout["accentColor"]) {
  return accentColors[accent] ?? (accent.startsWith("#") ? accent : accentColors.navy);
}

export function buildBuilderPreviewSections(content: BuilderContent, order: string[]): BuilderPreviewSection[] {
  const all: Record<string, BuilderPreviewSection> = {};
  const summary = clean(content.summary);
  if (summary) all.summary = { key: "summary", title: "Summary", items: [{ id: "summary", details: summary }] };

  const experience = content.experience.map((entry) => ({
    id: entry.id,
    title: clean(entry.title),
    subtitle: joinParts([entry.employer, entry.location, entry.employmentType]),
    org: clean(entry.employer),
    place: joinParts([entry.location, entry.employmentType]),
    meta: joinParts([entry.startDate, entry.current ? "Present" : entry.endDate], " – "),
    bullets: (entry.bullets ?? []).map((bullet) => bullet.trim()).filter(Boolean)
  })).filter((entry) => entry.title || entry.subtitle || entry.meta || entry.bullets.length);
  if (experience.length) all.experience = { key: "experience", title: "Experience", items: experience };

  const education = content.education.map((entry) => ({
    id: entry.id,
    title: clean(entry.degree),
    subtitle: joinParts([entry.institution, entry.fieldOfStudy, entry.location]),
    org: clean(entry.institution),
    place: clean(entry.location),
    field: clean(entry.fieldOfStudy),
    meta: joinParts([entry.startDate, entry.inProgress ? "Present" : entry.endDate], " – "),
    details: clean(entry.details)
  })).filter((entry) => entry.title || entry.subtitle || entry.meta || entry.details);
  if (education.length) all.education = { key: "education", title: "Education", items: education };

  const skills = content.skills.map((group) => {
    const tags = group.items.map((item) => item.trim()).filter(Boolean);
    return { id: group.id, title: clean(group.category), details: tags.join(", ") || undefined, tags };
  }).filter((entry) => entry.details);
  if (skills.length) all.skills = { key: "skills", title: "Skills", items: skills };

  const projects = content.projects.map((entry) => ({
    id: entry.id,
    title: clean(entry.name),
    subtitle: clean(entry.role),
    meta: joinParts([joinParts([entry.startDate, entry.endDate], " – "), entry.url]),
    details: clean(entry.description),
    bullets: (entry.bullets ?? []).map((bullet) => bullet.trim()).filter(Boolean),
    technologies: (entry.technologies ?? []).map((technology) => technology.trim()).filter(Boolean)
  })).filter((entry) => entry.title || entry.subtitle || entry.meta || entry.details || entry.bullets.length || entry.technologies.length);
  if (projects.length) all.projects = { key: "projects", title: "Projects", items: projects };

  const certifications = content.certifications.map((entry) => ({
    id: entry.id,
    title: clean(entry.name),
    subtitle: clean(entry.issuer),
    meta: joinParts([entry.issueDate ?? entry.date, entry.expiryDate ? `Expires ${entry.expiryDate}` : undefined, entry.credentialId ? `ID ${entry.credentialId}` : undefined, entry.url])
  })).filter((entry) => entry.title || entry.subtitle || entry.meta);
  if (certifications.length) all.certifications = { key: "certifications", title: "Certifications", items: certifications };

  const awards = content.awards.map((entry) => ({
    id: entry.id,
    title: clean(entry.title || entry.name),
    subtitle: clean(entry.issuer),
    meta: clean(entry.date),
    details: clean(entry.description || entry.details)
  })).filter((entry) => entry.title || entry.subtitle || entry.meta || entry.details);
  if (awards.length) all.awards = { key: "awards", title: "Awards", items: awards };

  const languageLine = content.languages.filter((entry) => clean(entry.language))
    .map((entry) => `${entry.language} (${entry.proficiency[0]!.toUpperCase()}${entry.proficiency.slice(1)})`).join(" · ");
  if (languageLine) all.languages = { key: "languages", title: "Languages", items: [{ id: "languages-line", details: languageLine }] };

  const customSections = content.customSections.map((section) => ({
    key: `custom:${section.id}`, title: section.title,
    items: section.entries.map((entry) => ({
      id: entry.id, title: clean(entry.title), subtitle: clean(entry.subtitle),
      meta: joinParts([entry.startDate, entry.endDate], " – "),
      bullets: (entry.bullets ?? []).map((bullet) => bullet.trim()).filter(Boolean)
    })).filter((entry) => entry.title || entry.subtitle || entry.meta || entry.bullets.length)
  })).filter((section) => section.items.length);
  for (const section of customSections) all[section.key] = section;

  const requestedOrder = order.filter((key) => key !== "customSections");
  const ordered = requestedOrder.map((key) => all[key]).filter((section): section is BuilderPreviewSection => Boolean(section));
  const remaining = Object.values(all).filter((section) => !requestedOrder.includes(section.key));
  return [...ordered, ...remaining];
}

/** Turn off for invented resumes, whose contact details lead nowhere. */
export const ResumeLinksContext = createContext(true);

const ResumeHighlightContext = createContext<string | undefined>(undefined);

export function ResumeHighlightProvider({ section, children }: { section?: string; children: ReactNode }) {
  return <ResumeHighlightContext.Provider value={section}>{children}</ResumeHighlightContext.Provider>;
}

export function useResumeHighlight(sectionKey: string) {
  return useContext(ResumeHighlightContext) === sectionKey;
}

const ResumePhotoContext = createContext<string | undefined>(undefined);

/** Supplies the resume's profile photo (an object or data URL) to the templates rendered inside it. */
export function ResumePhotoProvider({ url, children }: { url?: string | null; children: ReactNode }) {
  return <ResumePhotoContext.Provider value={url ?? undefined}>{children}</ResumePhotoContext.Provider>;
}

/** The photo a photo template should draw: the resume's photo, unless the user turned it off in Design. */
export function useResumePhoto(layout: ResumeLayoutSettings) {
  const url = useContext(ResumePhotoContext);
  return layout.showPhoto === false ? undefined : url;
}

/** Whether the resume has a photo at all, whatever the Show photo setting. */
export function useHasResumePhoto() {
  return Boolean(useContext(ResumePhotoContext));
}

/** A neutral silhouette for gallery thumbnails of sample resumes, so the gallery never shows a real person. */
export const PLACEHOLDER_PHOTO_URL = `data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' fill='#e2e8f0'/><circle cx='50' cy='39' r='17' fill='#94a3b8'/><path d='M16 100c2-21 16-35 34-35s32 14 34 35z' fill='#94a3b8'/></svg>"
)}`;

export function ResumePhoto({ src, size, shape = "circle", style }: { src: string; size: string; shape?: "circle" | "square"; style?: CSSProperties }) {
  return (
    <img
      className="resume-photo"
      src={src}
      alt="Profile photo"
      draggable={false}
      style={{ display: "block", width: size, height: size, flexShrink: 0, objectFit: "cover", borderRadius: shape === "circle" ? "50%" : 3, ...style }}
    />
  );
}

export function formatContactLocation(contact: ResumeContent["contact"]) {
  return joinParts([
    joinParts([contact.country, contact.city, contact.postcode], ", "),
    contact.location
  ]);
}

export type ContactItem = { kind: "location" | "phone" | "email" | "link"; text: string; href?: string; /** What the user called a link, such as LinkedIn. */ label?: string };

/** Contact details in display order, including profile links, for templates that show each item separately. */
export function contactItems(contact: ResumeContent["contact"]): ContactItem[] {
  const items: ContactItem[] = [];
  const location = formatContactLocation(contact);
  if (location) items.push({ kind: "location", text: location });
  const phone = clean(contact.phone);
  if (phone) items.push({ kind: "phone", text: phone });
  const email = clean(contact.email);
  if (email) items.push({ kind: "email", text: email });
  for (const link of contact.links ?? []) {
    const url = clean(link.url);
    const text = url ? url.replace(/^https?:\/\//i, "").replace(/\/$/, "") : clean(link.label);
    if (!text) continue;
    items.push({ kind: "link", text, label: clean(link.label), href: url && /^https?:\/\//i.test(url) ? url : undefined });
  }
  return items;
}

export function initialsOf(name: string | undefined) {
  const words = clean(name)?.split(/\s+/) ?? [];
  if (!words.length) return undefined;
  const first = words[0]![0] ?? "";
  const last = words.length > 1 ? words[words.length - 1]![0] ?? "" : "";
  return `${first}${last}`.toUpperCase();
}

export type HeadingStyle =
  | "rule" | "caps" | "accentBar" | "small-caps-rule" | "accent" | "flank" | "square" | "bold" | "sidebar"
  /** Portrait: caps on a pale accent band. */
  | "tint"
  /** Horizon: larger accent title in the body font with a hairline under it. */
  | "serif"
  /** Studio: caps with a short accent bar under them. */
  | "bar"
  /** Clarity: the title sits in a left gutter beside the section's entries. */
  | "gutter"
  /** Scholar: centered caps under a hairline. */
  | "centered"
  /** Spotlight: black caps under a hairline. */
  | "topline"
  /** Marker: white caps on a solid accent label. */
  | "marker"
  /** Broadsheet: larger title under a heavy rule. */
  | "heavy"
  /** Salon: centered, widely spaced title with a line on each side. */
  | "salon"
  /** Frame: title beside a short accent bar. */
  | "edge";

export type HeaderStyle = "plain" | "banner" | "modern" | "compact" | "centered" | "band" | "split" | "portrait" | "horizon" | "clarity" | "scholar" | "engineer" | "spotlight" | "marker" | "broadsheet" | "salon" | "harbor" | "frame" | "none";

type ResumePageProps = {
  layout: ResumeLayoutSettings;
  templateKey: string;
  headerStyle: HeaderStyle;
  headingStyle: HeadingStyle;
  columns?: 1 | 2;
  fontScale?: number;
  sectionGapScale?: number;
  paragraphGapScale?: number;
  lineHeightScale?: number;
  header: ReactNode;
  children: ReactNode;
};

export function ResumePage({
  layout, templateKey, headerStyle, headingStyle, columns = 1,
  fontScale = 1, sectionGapScale = 1, paragraphGapScale = 1, lineHeightScale = 1, header, children
}: ResumePageProps) {
  const accent = getAccentColor(layout.accentColor);
  const pageMargin = layout.pageMargin ?? DEFAULT_PAGE_MARGIN;
  const style = {
    "--builder-accent": accent,
    "--fs": `${densityFontSizes[layout.densityKey] * fontScale}pt`,
    "--muted": "#475569",
    "--gap-section": `${layout.sectionSpacing * sectionGapScale}pt`,
    "--gap-para": `${layout.paragraphSpacing * paragraphGapScale}pt`,
    "--lh": layout.lineSpacing * lineHeightScale,
    padding: `${pageMargin.top * 3.7795}px ${pageMargin.right * 3.7795}px ${pageMargin.bottom * 3.7795}px ${pageMargin.left * 3.7795}px`,
    fontFamily: getFontDef(layout.typographyKey).stack,
    fontSize: "var(--fs)",
    lineHeight: "var(--lh)",
    WebkitPrintColorAdjust: "exact",
    printColorAdjust: "exact"
  } as CSSProperties;

  return (
    <>
      <style>{`@media print { @page { size: A4; margin: ${pageMargin.top}mm ${pageMargin.right}mm ${pageMargin.bottom}mm ${pageMargin.left}mm; } }`}</style>
      <article
        className={cn("builder-paper border border-transparent bg-white text-slate-900", headerStyle === "banner" && "rounded-md", headingStyle === "accentBar" && "rounded-sm")}
        data-template={templateKey}
        data-header={headerStyle}
        data-heading-style={headingStyle}
        data-columns={columns}
        data-bold-body={layout.boldBody}
        style={style}
      >
        {header}
        <div
          className="resume-content flex flex-col"
          style={{
            display: columns === 2 ? "grid" : "flex",
            gridTemplateColumns: columns === 2 ? "repeat(2, minmax(0, 1fr))" : undefined,
            columnGap: columns === 2 ? "32px" : undefined
          }}
        >
          {children}
        </div>
      </article>
    </>
  );
}

export type ResumeEntryData = {
  id: string;
  title?: string;
  org?: string;
  dates?: string;
  details?: string;
  bullets?: string[];
  technologies?: string[];
};

export function Section({
  title, sectionKey, accent, variant, style, children
}: {
  title: string;
  sectionKey: string;
  accent: string;
  variant: HeadingStyle;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const highlighted = useContext(ResumeHighlightContext) === sectionKey;
  const legacyTitleStyle: CSSProperties = {
    color: accent,
    borderBottom: variant === "accent" ? "none" : `1px solid ${accent}`,
    fontSize: "1.05em",
    fontWeight: 700,
    fontVariant: variant === "small-caps-rule" ? "small-caps" : undefined,
    letterSpacing: variant === "caps" ? "0.14em" : variant === "accent" ? "0.06em" : "0.08em",
    lineHeight: 1.2,
    textTransform: variant === "small-caps-rule" ? "none" : "uppercase"
  };
  const designedTitleStyles: Partial<Record<HeadingStyle, CSSProperties>> = {
    flank: { display: "flex", alignItems: "center", gap: "0.8em", color: accent, fontSize: "1.05em", fontWeight: 700, letterSpacing: "0.16em", lineHeight: 1.2, textTransform: "uppercase" },
    square: { display: "flex", alignItems: "center", gap: "0.6em", color: "#0f172a", fontSize: "1em", fontWeight: 700, letterSpacing: "0.1em", lineHeight: 1.2, textTransform: "uppercase" },
    bold: { color: accent, fontSize: "1.25em", fontWeight: 700, letterSpacing: "-0.01em", lineHeight: 1.2, borderBottom: `2px solid color-mix(in srgb, ${accent} 22%, white)` },
    sidebar: { color: accent, fontSize: "0.92em", fontWeight: 700, letterSpacing: "0.14em", lineHeight: 1.2, textTransform: "uppercase" },
    tint: { color: accent, background: `color-mix(in srgb, ${accent} 10%, white)`, borderRadius: 3, padding: "0.3em 0.6em", fontSize: "0.98em", fontWeight: 700, letterSpacing: "0.12em", lineHeight: 1.2, textTransform: "uppercase" },
    serif: { color: accent, borderBottom: "1px solid #cbd5e1", fontSize: "1.2em", fontWeight: 600, letterSpacing: "0.01em", lineHeight: 1.2 },
    bar: { color: "#0f172a", fontSize: "1.02em", fontWeight: 700, letterSpacing: "0.12em", lineHeight: 1.2, textTransform: "uppercase" },
    gutter: { color: accent, fontSize: "0.86em", fontWeight: 700, letterSpacing: "0.12em", lineHeight: 1.45, textTransform: "uppercase", overflowWrap: "break-word" },
    centered: { color: accent, borderTop: "1px solid #94a3b8", paddingTop: "0.55em", fontSize: "1.05em", fontWeight: 700, letterSpacing: "0.08em", lineHeight: 1.2, textAlign: "center", textTransform: "uppercase" },
    topline: { color: "#0f172a", borderTop: "1px solid #cbd5e1", paddingTop: "0.75em", fontSize: "0.98em", fontWeight: 700, letterSpacing: "0.08em", lineHeight: 1.2, textTransform: "uppercase" },
    marker: { width: "fit-content", color: "#ffffff", background: accent, padding: "0.3em 0.7em", fontSize: "0.95em", fontWeight: 700, letterSpacing: "0.08em", lineHeight: 1.2, textTransform: "uppercase" },
    heavy: { color: "#0f172a", borderTop: `3px solid ${accent}`, paddingTop: "0.4em", fontSize: "1.3em", fontWeight: 700, lineHeight: 1.2 },
    salon: { display: "flex", alignItems: "center", gap: "1.1em", color: accent, fontSize: "0.98em", fontWeight: 600, letterSpacing: "0.22em", lineHeight: 1.2, textTransform: "uppercase" },
    edge: { color: "#0f172a", borderLeft: `4px solid ${accent}`, padding: "0.1em 0 0.1em 0.6em", fontSize: "1.12em", fontWeight: 700, lineHeight: 1.2 }
  };
  const gutter = variant === "gutter";
  const titleStyle: CSSProperties = { ...(designedTitleStyles[variant] ?? legacyTitleStyle), breakAfter: "avoid", pageBreakAfter: "avoid" };
  return (
    <section
      className={cn("resume-section", highlighted && "relative z-10 rounded-md bg-teal-50/70 p-2 -m-2 ring-2 ring-teal-300")}
      id={`builder-preview-section-${sectionKey}`}
      style={{
        marginTop: "var(--gap-section)",
        ...(gutter ? { display: "grid", gridTemplateColumns: "max(30mm, 9em) minmax(0, 1fr)", columnGap: "6mm", alignItems: "start" } : {}),
        ...style
      }}
    >
      <h3 className="pb-1" style={titleStyle}>
        {variant === "square" && <span aria-hidden="true" style={{ width: "0.55em", height: "0.55em", flexShrink: 0, background: accent }} />}
        {variant === "salon" && <span aria-hidden="true" style={{ flex: 1, height: 1, background: "#cbd5e1" }} />}
        {variant === "flank" || variant === "square" || variant === "salon" ? <span>{title}</span> : title}
        {(variant === "flank" || variant === "salon") && <span aria-hidden="true" style={{ flex: 1, height: 1, background: "#cbd5e1" }} />}
        {variant === "bar" && <span aria-hidden="true" style={{ display: "block", width: "2.2em", height: 3, marginTop: "0.4em", background: accent }} />}
      </h3>
      <div className={cn("flex flex-col", !gutter && "mt-2")} style={{ gap: "var(--gap-para)" }}>{children}</div>
    </section>
  );
}

export function Entry({
  entry, datePosition = "right", inlineTitle = false, datesOnTitle = true, compactRow = false, variant
}: {
  entry: ResumeEntryData;
  datePosition?: "left" | "right";
  inlineTitle?: boolean;
  datesOnTitle?: boolean;
  compactRow?: boolean;
  /** "timeline" keeps a date gutter on every entry and draws a connecting rail (see styles.css). */
  variant?: "timeline";
}) {
  const timeline = variant === "timeline";
  const leftDate = datePosition === "left" || timeline;
  const contentColumn = timeline || (leftDate && entry.dates) ? "2" : "1";
  const layoutStyle: CSSProperties = timeline ? {
    display: "grid", gridTemplateColumns: "var(--timeline-date-width) minmax(0, 1fr)", columnGap: "var(--timeline-gap)", position: "relative"
  } : leftDate ? {
    display: "grid", gridTemplateColumns: entry.dates ? "24mm minmax(0, 1fr)" : "minmax(0, 1fr)", columnGap: "8px"
  } : entry.dates && datesOnTitle ? {
    display: "grid", gridTemplateColumns: "minmax(0, 1fr) max-content", columnGap: "16px", alignItems: "start"
  } : { display: "block" };
  const titleOrgStyle: CSSProperties = leftDate
    ? { gridColumn: contentColumn, gridRow: "1" }
    : entry.dates && datesOnTitle ? { gridColumn: "1", gridRow: "1", minWidth: 0 } : {};
  const datesStyle: CSSProperties = leftDate
    ? { gridColumn: "1", gridRow: "1", color: "var(--muted)", fontSize: "0.92em", textAlign: timeline ? "right" : undefined }
    : datesOnTitle
      ? { gridColumn: "2", gridRow: "1", color: "var(--muted)", fontSize: "0.92em", textAlign: "right", whiteSpace: "nowrap" }
      : { display: "block", color: "var(--muted)", fontSize: "0.92em", textAlign: "right", whiteSpace: "nowrap", marginTop: 4 };
  const detailsStyle: CSSProperties = leftDate ? { gridColumn: contentColumn } : entry.dates && datesOnTitle ? { gridColumn: "1 / -1" } : {};
  const bulletsStyle: CSSProperties = leftDate ? { gridColumn: contentColumn } : entry.dates && datesOnTitle ? { gridColumn: "1 / -1" } : {};
  return (
    <article
      className={cn("resume-entry break-inside-avoid", leftDate && "resume-entry-left-date", !leftDate && entry.dates && "resume-entry-right-date", timeline && "resume-entry-timeline")}
      style={{ ...layoutStyle, breakInside: "avoid", pageBreakInside: "avoid" }}
    >
      <div className="resume-entry-title-org" style={titleOrgStyle}>
        {compactRow && (entry.title || entry.org) && <p className="resume-entry-title" style={{ fontSize: "1.05em", fontWeight: 700 }}>{entry.title}{entry.title && entry.org ? <span style={{ fontWeight: 400, color: "var(--muted)" }}> — </span> : null}{entry.org && <span style={{ fontWeight: 400, color: "var(--muted)" }}>{entry.org}</span>}</p>}
        {!compactRow && entry.title && !inlineTitle && <p className="resume-entry-title" style={{ fontSize: "1.1em", fontWeight: 700 }}>{entry.title}</p>}
        {!compactRow && entry.org && <p className="resume-entry-org" style={{ color: "var(--muted)", fontStyle: "italic" }}>{entry.org}</p>}
      </div>
      {entry.dates && <p className="resume-entry-dates" style={datesStyle}>{entry.dates}</p>}
      {entry.details && (
        inlineTitle && entry.title
          ? <p className="resume-entry-details" style={detailsStyle}><strong>{entry.title}: </strong>{entry.details}</p>
          : <p className="resume-entry-details mt-1" style={detailsStyle}>{entry.details}</p>
      )}
      {!!entry.technologies?.length && <p className="resume-entry-technologies mt-1" style={{ color: "var(--muted)", fontSize: "0.92em", ...detailsStyle }}>Technologies: {entry.technologies.join(", ")}</p>}
      {!!entry.bullets?.length && (
        <ul className="resume-bullets list-disc space-y-0.5 pl-4" style={{ fontSize: "1em", fontWeight: 400, marginTop: "var(--gap-para)", ...bulletsStyle }}>
          {entry.bullets.map((bullet, index) => <li key={`${entry.id}-bullet-${index}`} style={{ orphans: 2, widows: 2 }}>{bullet}</li>)}
        </ul>
      )}
    </article>
  );
}

export function Header({
  content, layout, templateKey, style = "plain", accentBar = false
}: {
  content: ResumeContent;
  layout: ResumeLayoutSettings;
  templateKey: string;
  style?: "plain" | "banner" | "modern" | "compact";
  accentBar?: boolean;
}) {
  const highlighted = useContext(ResumeHighlightContext) === "heading";
  const accent = getAccentColor(layout.accentColor);
  const contactLocation = formatContactLocation(content.contact);
  const contactLine = joinParts([contactLocation, clean(content.contact.phone), clean(content.contact.email)]);
  const headerBase: CSSProperties = {
    color: style === "banner" ? "#ffffff" : accent,
    backgroundColor: style === "banner" ? "#0f172a" : "#ffffff",
    borderBottom: style === "banner" ? `4px solid ${accent}` : `1px solid ${accent}`,
    borderLeft: accentBar ? `8px solid ${accent}` : undefined,
    padding: 0,
    // Keep a visible gap between the contact divider and the first resume section.
    marginBottom: 8
  };
  const headlineStyle: CSSProperties = {
    color: style === "banner" ? "#ffffff" : accent,
    fontSize: "1.2em",
    opacity: 0.9
  };
  return (
    <header className={cn(`resume-header resume-header-${style}`, highlighted && "relative z-10 ring-2 ring-inset ring-teal-300")} id="builder-preview-section-heading" data-template-header={templateKey} style={headerBase}>
      {style === "compact" ? (
        <>
          <div className="flex items-baseline justify-between gap-3">
            {clean(content.contact.name) && <h2 className="tracking-tight" style={{ fontSize: "2em", fontWeight: 700 }}>{clean(content.contact.name)}</h2>}
            {clean(content.contact.headline) && <p style={headlineStyle}>{clean(content.contact.headline)}</p>}
          </div>
          {contactLine && <p className="resume-contact mt-1" style={{ color: accent, fontSize: "0.9em" }}>{contactLine}</p>}
        </>
      ) : (
        <>
          {clean(content.contact.name) && <h2 className="tracking-tight" style={{ fontSize: style === "modern" ? "3em" : "2.6em", fontWeight: 700, color: style === "modern" ? "#0f172a" : undefined }}>{clean(content.contact.name)}</h2>}
          {clean(content.contact.headline) && <p className="mt-1" style={headlineStyle}>{clean(content.contact.headline)}</p>}
          {contactLine && <p className="resume-contact mt-2" style={{ color: style === "banner" ? "#ffffff" : accent, fontSize: "0.92em", opacity: 0.8 }}>{contactLine}</p>}
        </>
      )}
    </header>
  );
}
