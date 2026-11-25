export type FontGroup = "Sans serif" | "Serif";

export type FontDef = {
  key: string;
  label: string;
  group: FontGroup;
  stack: string;
  /** Shown after the name in the font menu. */
  note?: string;
};

// Keep keys in sync with api/src/modules/resumeBuilder/font-registry.ts. Keys are saved in resume layouts.
export const FONTS = [
  { key: "inter", label: "Inter", group: "Sans serif", stack: "Inter, ui-sans-serif, system-ui, sans-serif" },
  { key: "roboto", label: "Roboto", group: "Sans serif", stack: "Roboto, ui-sans-serif, system-ui, sans-serif" },
  { key: "open-sans", label: "Open Sans", group: "Sans serif", stack: "'Open Sans', ui-sans-serif, system-ui, sans-serif" },
  { key: "lato", label: "Lato", group: "Sans serif", stack: "Lato, ui-sans-serif, system-ui, sans-serif" },
  { key: "source-sans-3", label: "Source Sans 3", group: "Sans serif", stack: "'Source Sans 3', ui-sans-serif, system-ui, sans-serif" },
  { key: "ibm-plex-sans", label: "IBM Plex Sans", group: "Sans serif", stack: "'IBM Plex Sans', ui-sans-serif, system-ui, sans-serif" },
  { key: "work-sans", label: "Work Sans", group: "Sans serif", stack: "'Work Sans', ui-sans-serif, system-ui, sans-serif" },
  { key: "carlito", label: "Carlito", note: "similar to Calibri", group: "Sans serif", stack: "Carlito, Calibri, ui-sans-serif, system-ui, sans-serif" },
  { key: "arimo", label: "Arimo", note: "similar to Arial", group: "Sans serif", stack: "Arimo, Arial, ui-sans-serif, system-ui, sans-serif" },
  { key: "lora", label: "Lora", group: "Serif", stack: "Lora, Georgia, 'Times New Roman', serif" },
  { key: "merriweather", label: "Merriweather", group: "Serif", stack: "Merriweather, Georgia, 'Times New Roman', serif" },
  { key: "source-serif-4", label: "Source Serif 4", group: "Serif", stack: "'Source Serif 4', Georgia, 'Times New Roman', serif" },
  { key: "libre-baskerville", label: "Libre Baskerville", group: "Serif", stack: "'Libre Baskerville', Georgia, 'Times New Roman', serif" },
  { key: "pt-serif", label: "PT Serif", group: "Serif", stack: "'PT Serif', Georgia, 'Times New Roman', serif" },
  { key: "eb-garamond", label: "EB Garamond", group: "Serif", stack: "'EB Garamond', Georgia, 'Times New Roman', serif" }
] as const satisfies readonly FontDef[];

export const fontGroups: FontGroup[] = ["Sans serif", "Serif"];

export type FontKey = (typeof FONTS)[number]["key"];

export const fontKeys = FONTS.map(({ key }) => key) as [FontKey, ...FontKey[]];

export const legacyFontKeyMap: Record<string, FontKey> = {
  "Modern sans": "inter",
  "modern-sans": "inter",
  "Classic serif": "lora",
  "classic-serif": "lora",
  "clean-sans": "source-sans-3",
  arial: "arimo",
  calibri: "carlito",
  verdana: "source-sans-3",
  trebuchet: "lato",
  georgia: "lora",
  times: "eb-garamond"
};

export function normalizeFontKey(key: string): FontKey {
  const normalized = legacyFontKeyMap[key] ?? key;
  if (!fontKeys.includes(normalized as FontKey)) throw new Error(`Unsupported typography key: ${key}`);
  return normalized as FontKey;
}

export function getFontDef(key: string) {
  return FONTS.find((font) => font.key === normalizeFontKey(key)) ?? FONTS[0];
}
