import type { Analysis } from "@/lib/types";
import { SECTION_TITLE } from "@/components/page-layout";
import { ScoreParts } from "@/components/score-parts";

export function ScoreTable({ analysis, usedAi }: { analysis: Analysis; usedAi: boolean }) {
  const breakdown = analysis.scoreBreakdownJson;
  // Checks scored before v2 used other weights.
  const weighted = analysis.scoringVersion === "v2";
  const title = weighted ? "How the score adds up" : "What the score is made of";
  return (
    <section aria-labelledby="score-heading">
      <h2 id="score-heading" className={SECTION_TITLE}>{title}</h2>
      {breakdown && weighted && <p className="mt-1.5 max-w-[68ch] text-muted-foreground">Each part is scored out of 100. The percentage is how much it counts.</p>}
      {breakdown
        ? <div className="mt-3.5"><ScoreParts label={title} breakdown={breakdown} weighted={weighted} /></div>
        : <p className="mt-2 text-muted-foreground">No breakdown was saved for this check.</p>}
      <p className="mt-5 max-w-[68ch] text-muted-foreground">
        {usedAi ? "The score blends dawn's rules with an AI review, so the parts may not add up exactly." : "The score comes from dawn's rules only."} It is advice. It can't predict what this employer's system will do.
      </p>
    </section>
  );
}
