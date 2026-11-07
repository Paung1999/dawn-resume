import fs from "node:fs";
import { FONTS, getFontDef, type FontKey } from "./font-registry";

const fontWeights = [400, 700] as const;
let embeddedFontFaces: string | undefined;

function resolveFontFile(fontKey: FontKey, weight: (typeof fontWeights)[number]) {
  const modulePath = `@fontsource/${fontKey}/files/${fontKey}-latin-${weight}-normal.woff2`;
  try {
    return require.resolve(modulePath);
  } catch {
    throw new Error(`Bundled font file is missing for ${fontKey} (${weight}).`);
  }
}

export function renderEmbeddedFontFaces() {
  if (embeddedFontFaces) return embeddedFontFaces;
  embeddedFontFaces = FONTS.flatMap((font) => fontWeights.map((weight) => {
    const filePath = resolveFontFile(font.key, weight);
    const file = fs.readFileSync(filePath).toString("base64");
    return `@font-face{font-family:${JSON.stringify(font.label)};font-style:normal;font-display:block;font-weight:${weight};src:url(data:font/woff2;base64,${file}) format("woff2");}`;
  })).join("");
  return embeddedFontFaces;
}

export function getPdfFont(key: string) {
  return getFontDef(key);
}
