import type { ComponentType } from "react";
import {
  COMPACT_ONE_PAGE_DEFAULTS,
  CompactOnePageTemplate,
  createLegacyTemplate,
  LEDGER_FINANCE_DEFAULTS,
  LedgerFinanceTemplate,
  MODERN_LEFT_DATE_DEFAULTS,
  ModernLeftDateTemplate,
  type TemplateDefaults
} from "@/components/resume-templates";
import type { ResumeTemplateProps } from "@/components/resume-primitives";

export type TemplateCategory = "classic" | "modern" | "minimal";

export type TemplateDefinition = {
  key: string;
  name: string;
  category: TemplateCategory;
  atsSafe: boolean;
  defaults: TemplateDefaults;
  Component: ComponentType<ResumeTemplateProps>;
};

function legacy<const Key extends string>(
  key: Key,
  name: string,
  category: TemplateCategory,
  atsSafe: boolean,
  defaults: TemplateDefaults
): TemplateDefinition & { key: Key } {
  return { key, name, category, atsSafe, defaults, Component: createLegacyTemplate(key, defaults) };
}

export const templateRegistry = [
  legacy("classic", "Classic", "classic", true, { headerStyle: "plain", headingStyle: "rule", columns: 1 }),
  legacy("modern", "Modern (legacy)", "modern", true, { headerStyle: "banner", headingStyle: "caps", columns: 1 }),
  legacy("editorial", "Editorial", "classic", true, { headerStyle: "plain", headingStyle: "accentBar", columns: 1 }),
  legacy("minimal", "Minimal", "minimal", true, { headerStyle: "plain", headingStyle: "caps", columns: 1 }),
  legacy("signal", "Signal", "modern", true, { headerStyle: "banner", headingStyle: "accentBar", columns: 1 }),
  legacy("atelier", "Atelier", "minimal", true, { headerStyle: "plain", headingStyle: "accentBar", columns: 1 }),
  legacy("ledger", "Ledger (legacy)", "classic", true, { headerStyle: "plain", headingStyle: "caps", columns: 1 }),
  legacy("split", "Artistic", "modern", false, { headerStyle: "banner", headingStyle: "accentBar", columns: 2 }),
  legacy("bloom", "Bloom", "minimal", false, { headerStyle: "plain", headingStyle: "rule", columns: 2 }),
  legacy("timeless", "Timeless", "classic", true, { headerStyle: "plain", headingStyle: "caps", columns: 1 }),
  {
    key: "ledger_finance", name: "Ledger", category: "classic", atsSafe: true,
    defaults: LEDGER_FINANCE_DEFAULTS,
    Component: LedgerFinanceTemplate
  },
  {
    key: "modern_left_date", name: "Modern", category: "modern", atsSafe: true,
    defaults: MODERN_LEFT_DATE_DEFAULTS,
    Component: ModernLeftDateTemplate
  },
  {
    key: "compact_onepage", name: "Compact", category: "minimal", atsSafe: true,
    defaults: COMPACT_ONE_PAGE_DEFAULTS,
    Component: CompactOnePageTemplate
  }
] satisfies TemplateDefinition[];

export type TemplateKey = (typeof templateRegistry)[number]["key"];
export const builtInTemplateKeys = templateRegistry.map(({ key }) => key) as [TemplateKey, ...TemplateKey[]];

export function getTemplateDef(key: string) {
  return templateRegistry.find((template) => template.key === key) ?? templateRegistry.find((template) => template.key === "classic")!;
}
