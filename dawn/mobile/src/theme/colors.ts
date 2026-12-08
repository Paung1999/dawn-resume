/**
 * The app's colors, taken from the web theme tokens in web/src/styles.css so both apps look the same.
 * Keep the two in step: when a token changes there, change it here.
 */
export type ThemeColors = {
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  surfaceMuted: string;
  field: string;
  primary: string;
  primaryForeground: string;
  muted: string;
  mutedForeground: string;
  subtleForeground: string;
  accent: string;
  accentForeground: string;
  brand: string;
  brandForeground: string;
  success: string;
  warning: string;
  warningSoft: string;
  warningBorder: string;
  danger: string;
  dangerSoft: string;
  dangerBorder: string;
  border: string;
  input: string;
  ring: string;
};

export const lightColors: ThemeColors = {
  background: "hsl(200, 24%, 95%)",
  foreground: "hsl(222, 47%, 11%)",
  card: "hsl(0, 0%, 100%)",
  cardForeground: "hsl(222, 47%, 11%)",
  surfaceMuted: "hsl(205, 33%, 97%)",
  field: "hsl(0, 0%, 100%)",
  primary: "hsl(222, 47%, 11%)",
  primaryForeground: "hsl(210, 40%, 98%)",
  muted: "hsl(205, 30%, 93%)",
  mutedForeground: "hsl(215, 18%, 42%)",
  subtleForeground: "hsl(215, 25%, 27%)",
  accent: "hsl(168, 76%, 94%)",
  accentForeground: "hsl(172, 66%, 24%)",
  brand: "hsl(175, 77%, 26%)",
  brandForeground: "hsl(0, 0%, 100%)",
  success: "hsl(175, 84%, 26%)",
  warning: "hsl(28, 74%, 30%)",
  warningSoft: "hsl(48, 100%, 95%)",
  warningBorder: "hsl(48, 97%, 77%)",
  danger: "hsl(0, 74%, 42%)",
  dangerSoft: "hsl(0, 86%, 97%)",
  dangerBorder: "hsl(0, 96%, 89%)",
  border: "hsl(210, 24%, 87%)",
  input: "hsl(212, 24%, 84%)",
  ring: "hsl(172, 66%, 38%)"
};

export const darkColors: ThemeColors = {
  background: "hsl(222, 47%, 7%)",
  foreground: "hsl(210, 40%, 96%)",
  card: "hsl(222, 36%, 13%)",
  cardForeground: "hsl(210, 40%, 96%)",
  surfaceMuted: "hsl(222, 35%, 14%)",
  field: "hsl(222, 45%, 8%)",
  primary: "hsl(210, 40%, 96%)",
  primaryForeground: "hsl(222, 47%, 11%)",
  muted: "hsl(217, 33%, 17%)",
  mutedForeground: "hsl(215, 20%, 65%)",
  subtleForeground: "hsl(215, 20%, 80%)",
  accent: "hsl(175, 50%, 14%)",
  accentForeground: "hsl(170, 70%, 80%)",
  brand: "hsl(171, 77%, 64%)",
  brandForeground: "hsl(222, 47%, 11%)",
  success: "hsl(171, 77%, 64%)",
  warning: "hsl(43, 96%, 65%)",
  warningSoft: "hsl(35, 60%, 14%)",
  warningBorder: "hsl(35, 60%, 30%)",
  danger: "hsl(0, 90%, 75%)",
  dangerSoft: "hsl(0, 50%, 15%)",
  dangerBorder: "hsl(0, 50%, 32%)",
  border: "hsl(217, 28%, 24%)",
  input: "hsl(215, 20%, 45%)",
  ring: "hsl(171, 77%, 50%)"
};

/** Fixed brand colors from docs/brand/BRAND.md. They do not change with the theme. */
export const brand = {
  night: "#0B1220",
  navy: "#0F172A",
  slate: "#1E293B",
  mint: "#00F0D4",
  sky: "#00BCE8",
  teal: "#5DEAD5",
  deepTeal: "#137169",
  cloud: "#F1F5F9",
  mist: "#94A3B8"
} as const;

/** Score bar fills, from web/src/lib/score-bars.ts (Tailwind teal, cyan, amber, violet, and red 400). */
export const scoreBarColors = {
  teal: "#2DD4BF",
  cyan: "#22D3EE",
  amber: "#FBBF24",
  purple: "#A78BFA",
  red: "rgba(248, 113, 113, 0.8)"
} as const;
