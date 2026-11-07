export const SCORE_BAR_COLORS = {
  teal: "bg-teal-400",
  cyan: "bg-cyan-400",
  amber: "bg-amber-400",
  purple: "bg-violet-400",
  red: "bg-red-400/80"
} as const;

export const SCORE_BAR_TRACK_CLASS = "h-2 rounded-full bg-slate-200";
export const SCORE_BAR_FILL_CLASS = "h-2 rounded-full";

export function scoreBarColor(score: number) {
  if (score >= 80) return SCORE_BAR_COLORS.teal;
  if (score >= 70) return SCORE_BAR_COLORS.cyan;
  if (score >= 60) return SCORE_BAR_COLORS.amber;
  if (score >= 50) return SCORE_BAR_COLORS.purple;
  return SCORE_BAR_COLORS.red;
}
