import type { Analysis, ScoreBreakdown } from "@/lib/types";

/** The weights of scoring v2, in percent. */
const SIGNALS: Array<{ key: keyof ScoreBreakdown; name: string; detail: string; weight: number }> = [
  { key: "keywordAlignment", name: "Keywords", detail: "The job's terms found in your resume. Required ones count most.", weight: 35 },
  { key: "skillsEvidence", name: "Skills in use", detail: "Full credit when a job shows the skill, less when it is only listed.", weight: 20 },
  { key: "achievementsClarity", name: "Results", detail: "Lines that open with an action and include a number.", weight: 15 },
  { key: "structureReadability", name: "Structure", detail: "The expected sections, at a sensible length.", weight: 15 },
  { key: "jobCoverage", name: "Job coverage", detail: "How many lines of the job post your resume answers.", weight: 15 }
];
const HEAVIEST = Math.max(...SIGNALS.map((signal) => signal.weight));

export function ScoreTable({ analysis, usedAi }: { analysis: Analysis; usedAi: boolean }) {
  const breakdown = analysis.scoreBreakdownJson;
  // Checks scored before v2 used other weights.
  const weighted = analysis.scoringVersion === "v2";
  return (
    <section aria-labelledby="score-heading">
      <h2 id="score-heading" className="text-[1.375rem] font-semibold leading-tight">{weighted && analysis.overallScore != null ? `How the ${analysis.overallScore} adds up` : "What the score is made of"}</h2>
      {breakdown ? (
        <table aria-labelledby="score-heading" className="mt-3 w-full table-fixed text-left">
          <thead className="text-[0.9375rem] text-muted-foreground">
            <tr className="border-b border-foreground">
              <th scope="col" className="py-2.5 pr-4 font-medium">What dawn checks</th>
              <th scope="col" className="w-[30%] py-2.5 pr-4 font-medium sm:w-[45%]">{weighted ? "Weight" : <span className="sr-only">Bar</span>}</th>
              <th scope="col" className="w-16 py-2.5 text-right font-medium">Result</th>
            </tr>
          </thead>
          <tbody>
            {SIGNALS.map(({ key, name, detail, weight }) => {
              const value = Math.max(0, Math.min(100, breakdown[key] ?? 0));
              return (
                <tr key={key} className="border-b align-top last:border-b-0">
                  <th scope="row" className="break-words py-4 pr-4 font-normal"><span className="block text-[1.1875rem] font-semibold leading-snug">{name}</span><span className="mt-0.5 block text-muted-foreground">{detail}</span></th>
                  <td className="py-5 pr-4">
                    <div className="h-3.5 bg-muted" style={{ width: weighted ? `${(weight / HEAVIEST) * 100}%` : "100%" }}><div className="h-3.5 bg-brand" style={{ width: `${value}%` }} /></div>
                    {weighted && <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">{weight}%</p>}
                  </td>
                  <td className="py-4 text-right text-[1.625rem] font-semibold leading-snug tabular-nums">{value}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : <p className="mt-2 text-muted-foreground">No breakdown was saved for this check.</p>}
      <p className="mt-5 max-w-[68ch] text-muted-foreground">
        {usedAi ? "The score blends dawn's rules with an AI review, so the parts may not add up exactly." : "The score comes from dawn's rules only."} It is advice. It can't predict what this employer's system will do.
      </p>
    </section>
  );
}
