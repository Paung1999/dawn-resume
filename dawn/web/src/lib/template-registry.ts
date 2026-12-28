import type { ComponentType } from "react";
import {
  BOLD_HEADER_DEFAULTS,
  BoldHeaderTemplate,
  CLARITY_DEFAULTS,
  ClarityTemplate,
  COMPACT_ONE_PAGE_DEFAULTS,
  CompactOnePageTemplate,
  createLegacyTemplate,
  EXECUTIVE_DEFAULTS,
  ExecutiveTemplate,
  HORIZON_DEFAULTS,
  HorizonTemplate,
  LEDGER_FINANCE_DEFAULTS,
  LedgerFinanceTemplate,
  MODERN_LEFT_DATE_DEFAULTS,
  ModernLeftDateTemplate,
  PORTRAIT_DEFAULTS,
  PortraitTemplate,
  SIDEBAR_DEFAULTS,
  SidebarTemplate,
  STUDIO_DEFAULTS,
  StudioTemplate,
  TIMELINE_DEFAULTS,
  TimelineTemplate,
  type TemplateDefaults
} from "@/components/resume-templates";
import {
  BROADSHEET_DEFAULTS,
  BroadsheetTemplate,
  ENGINEER_DEFAULTS,
  EngineerTemplate,
  FRAME_DEFAULTS,
  FrameTemplate,
  HARBOR_DEFAULTS,
  HarborTemplate,
  MARKER_DEFAULTS,
  MarkerTemplate,
  SALON_DEFAULTS,
  SalonTemplate,
  SCHOLAR_DEFAULTS,
  ScholarTemplate,
  SPOTLIGHT_DEFAULTS,
  SpotlightTemplate
} from "@/components/resume-templates-more";
import type { ResumeTemplateProps } from "@/components/resume-primitives";
import type { FontKey } from "@/lib/font-registry";
import type { TemplateSampleKey } from "@/lib/template-samples";

export type TemplateCategory = "classic" | "modern" | "minimal";

export type TemplateDefinition = {
  key: string;
  name: string;
  category: TemplateCategory;
  atsSafe: boolean;
  defaults: TemplateDefaults;
  Component: ComponentType<ResumeTemplateProps>;
  /** One line shown under the name in the gallery. */
  description?: string;
  /** Font applied when the template is chosen. The user can still change it afterwards. */
  defaultFont?: FontKey;
  /** Sample resume shown in the gallery thumbnail while the user's own resume is mostly empty. */
  sample?: TemplateSampleKey;
  /** Retired from the gallery. Kept so resumes that already use it still render and export. */
  hidden?: boolean;
  /** Shows the resume's profile photo when there is one. Other templates leave the photo out. */
  supportsPhoto?: boolean;
};

function legacy<const Key extends string>(
  key: Key,
  name: string,
  category: TemplateCategory,
  atsSafe: boolean,
  defaults: TemplateDefaults,
  extra: Partial<Pick<TemplateDefinition, "description" | "sample" | "hidden">> = { hidden: true }
): TemplateDefinition & { key: Key } {
  return { key, name, category, atsSafe, defaults, Component: createLegacyTemplate(key, defaults), ...extra };
}

export const templateRegistry = [
  {
    key: "executive", name: "Executive", category: "classic", atsSafe: true,
    description: "Centered serif heading for senior, finance and legal roles.",
    defaultFont: "eb-garamond", sample: "finance",
    defaults: EXECUTIVE_DEFAULTS,
    Component: ExecutiveTemplate
  },
  {
    key: "sidebar", name: "Sidebar", category: "modern", atsSafe: false,
    description: "Tinted side column for contact details, skills and languages.",
    defaultFont: "lato", sample: "design", supportsPhoto: true,
    defaults: SIDEBAR_DEFAULTS,
    Component: SidebarTemplate
  },
  {
    key: "timeline", name: "Timeline", category: "modern", atsSafe: true,
    description: "Career history along a timeline with dates in the margin.",
    defaultFont: "source-sans-3", sample: "engineering",
    defaults: TIMELINE_DEFAULTS,
    Component: TimelineTemplate
  },
  {
    key: "bold_header", name: "Bold Header", category: "modern", atsSafe: true,
    description: "Color header band and skill tags for a confident first impression.",
    defaultFont: "inter", sample: "marketing", supportsPhoto: true,
    defaults: BOLD_HEADER_DEFAULTS,
    Component: BoldHeaderTemplate
  },
  {
    key: "portrait", name: "Portrait", category: "modern", atsSafe: true,
    description: "Round photo beside your name, with tinted section headings.",
    defaultFont: "open-sans", sample: "engineering", supportsPhoto: true,
    defaults: PORTRAIT_DEFAULTS,
    Component: PortraitTemplate
  },
  {
    key: "horizon", name: "Horizon", category: "classic", atsSafe: true,
    description: "Serif layout with a square photo and a double rule under the heading.",
    defaultFont: "lora", sample: "finance", supportsPhoto: true,
    defaults: HORIZON_DEFAULTS,
    Component: HorizonTemplate
  },
  {
    key: "studio", name: "Studio", category: "modern", atsSafe: false,
    description: "Bold color column with your photo, contact details and skills.",
    defaultFont: "work-sans", sample: "design", supportsPhoto: true,
    defaults: STUDIO_DEFAULTS,
    Component: StudioTemplate
  },
  {
    key: "clarity", name: "Clarity", category: "minimal", atsSafe: true,
    description: "Quiet single column with section names in the left margin.",
    defaultFont: "ibm-plex-sans", sample: "marketing",
    defaults: CLARITY_DEFAULTS,
    Component: ClarityTemplate
  },
  {
    key: "spotlight", name: "Spotlight", category: "modern", atsSafe: true,
    description: "Your name and job titles in color, so each role stands out.",
    defaultFont: "source-sans-3", sample: "engineering",
    defaults: SPOTLIGHT_DEFAULTS,
    Component: SpotlightTemplate
  },
  {
    key: "harbor", name: "Harbor", category: "modern", atsSafe: false,
    description: "Open header with skills and languages in a right-hand column.",
    defaultFont: "lato", sample: "marketing", supportsPhoto: true,
    defaults: HARBOR_DEFAULTS,
    Component: HarborTemplate
  },
  {
    key: "scholar", name: "Scholar", category: "classic", atsSafe: true,
    description: "Employer or school first, for academic, government and law roles.",
    defaultFont: "pt-serif", sample: "finance",
    defaults: SCHOLAR_DEFAULTS,
    Component: ScholarTemplate
  },
  {
    key: "engineer", name: "Engineer", category: "minimal", atsSafe: true,
    description: "Dense serif lines that fit more on each page.",
    defaultFont: "source-serif-4", sample: "engineering",
    defaults: ENGINEER_DEFAULTS,
    Component: EngineerTemplate
  },
  {
    key: "marker", name: "Marker", category: "modern", atsSafe: true,
    description: "Section names as solid color labels that are easy to find.",
    defaultFont: "work-sans", sample: "marketing",
    defaults: MARKER_DEFAULTS,
    Component: MarkerTemplate
  },
  {
    key: "broadsheet", name: "Broadsheet", category: "classic", atsSafe: true,
    description: "Oversized serif name and heavy rules, like a front page.",
    defaultFont: "source-serif-4", sample: "design",
    defaults: BROADSHEET_DEFAULTS,
    Component: BroadsheetTemplate
  },
  {
    key: "salon", name: "Salon", category: "minimal", atsSafe: true,
    description: "Centered and airy, with your photo above a widely spaced name.",
    defaultFont: "lato", sample: "design", supportsPhoto: true,
    defaults: SALON_DEFAULTS,
    Component: SalonTemplate
  },
  {
    key: "frame", name: "Frame", category: "classic", atsSafe: true,
    description: "Contact details in labelled columns, with a square photo.",
    defaultFont: "arimo", sample: "finance", supportsPhoto: true,
    defaults: FRAME_DEFAULTS,
    Component: FrameTemplate
  },
  legacy("classic", "Classic", "classic", true, { headerStyle: "plain", headingStyle: "rule", columns: 1 }, {
    description: "Traditional single column that suits any industry.", sample: "design"
  }),
  {
    key: "ledger_finance", name: "Ledger", category: "classic", atsSafe: true,
    description: "Small-caps headings and inline skill groups.",
    sample: "finance",
    defaults: LEDGER_FINANCE_DEFAULTS,
    Component: LedgerFinanceTemplate
  },
  {
    key: "modern_left_date", name: "Modern", category: "modern", atsSafe: true,
    description: "Dates in a left gutter for quick scanning.",
    sample: "engineering",
    defaults: MODERN_LEFT_DATE_DEFAULTS,
    Component: ModernLeftDateTemplate
  },
  {
    key: "compact_onepage", name: "Compact", category: "minimal", atsSafe: true,
    description: "Tighter spacing to fit more on one page.",
    sample: "marketing",
    defaults: COMPACT_ONE_PAGE_DEFAULTS,
    Component: CompactOnePageTemplate
  },
  legacy("modern", "Modern (legacy)", "modern", true, { headerStyle: "banner", headingStyle: "caps", columns: 1 }),
  legacy("editorial", "Editorial", "classic", true, { headerStyle: "plain", headingStyle: "accentBar", columns: 1 }),
  legacy("minimal", "Minimal", "minimal", true, { headerStyle: "plain", headingStyle: "caps", columns: 1 }),
  legacy("signal", "Signal", "modern", true, { headerStyle: "banner", headingStyle: "accentBar", columns: 1 }),
  legacy("atelier", "Atelier", "minimal", true, { headerStyle: "plain", headingStyle: "accentBar", columns: 1 }),
  legacy("ledger", "Ledger (legacy)", "classic", true, { headerStyle: "plain", headingStyle: "caps", columns: 1 }),
  legacy("split", "Artistic", "modern", false, { headerStyle: "banner", headingStyle: "accentBar", columns: 2 }),
  legacy("bloom", "Bloom", "minimal", false, { headerStyle: "plain", headingStyle: "rule", columns: 2 }),
  legacy("timeless", "Timeless", "classic", true, { headerStyle: "plain", headingStyle: "caps", columns: 1 })
] satisfies TemplateDefinition[];

export type TemplateKey = (typeof templateRegistry)[number]["key"];
export const builtInTemplateKeys = templateRegistry.map(({ key }) => key) as [TemplateKey, ...TemplateKey[]];

export function getTemplateDef(key: string): TemplateDefinition {
  return templateRegistry.find((template) => template.key === key) ?? templateRegistry.find((template) => template.key === "classic")!;
}

/** Names of the gallery templates that show a profile photo, for the photo upload hint. */
export function photoTemplateNames(): string[] {
  return templateRegistry.filter((template: TemplateDefinition) => template.supportsPhoto && !template.hidden).map((template) => template.name);
}

/** Templates offered in the gallery, plus the current one if it has been retired so the user can still see it. */
export function galleryTemplates(currentKey?: string): TemplateDefinition[] {
  return templateRegistry.filter((template: TemplateDefinition) => !template.hidden || template.key === currentKey);
}
