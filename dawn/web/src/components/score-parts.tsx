import type { ScoreBreakdown } from "@/lib/types";
import { OutOf100 } from "@/components/out-of";

/** The weights of scoring v2, in percent. They match OVERALL_WEIGHTS in api/src/services/analysis/scoring.ts. */
const PARTS: Array<{ key: keyof ScoreBreakdown; name: string; detail: string; weight: number }> = [
  { key: "keywordAlignment", name: "Keywords", detail: "The job's terms found in your resume. Required ones count most.", weight: 35 },
  { key: "skillsEvidence", name: "Skills in use", detail: "Full credit when a job shows the skill, less when it is only listed.", weight: 20 },
  { key: "achievementsClarity", name: "Results", detail: "Lines that open with an action and include a number.", weight: 15 },
  { key: "structureReadability", name: "Structure", detail: "The expected sections, at a sensible length.", weight: 15 },
  { key: "jobCoverage", name: "Job coverage", detail: "How many lines of the job post your resume answers.", weight: 15 }
];
const HEAVIEST = Math.max(...PARTS.map((part) => part.weight));

/** The parts of a score. A longer bar counts for more, and the filled part is what the resume earned. It is a table that wraps on phones. */
export function ScoreParts({ label, breakdown, weighted = true }: { label: string; breakdown: Partial<ScoreBreakdown>; weighted?: boolean }) {
  return (
    <div role="table" aria-label={label} className="border-t border-foreground">
      <div role="row" className="sr-only">
        <span role="columnheader">What dawn checks</span>
        <span role="columnheader">{weighted ? "Weight" : "Bar"}</span>
        <span role="columnheader">Result</span>
      </div>
      {PARTS.map(({ key, name, detail, weight }) => {
        const value = Math.max(0, Math.min(100, breakdown[key] ?? 0));
        return (
          <div key={key} role="row" className="flex flex-wrap items-center gap-x-8 gap-y-2 border-b py-[1.125rem]">
            <div role="rowheader" className="min-w-0 flex-[1_1_17rem]">
              <span className="block text-lg font-semibold leading-snug">{name}</span>
              <span className="block text-muted-foreground">{detail}</span>
            </div>
            <div className="flex flex-[1_1_16rem] items-center gap-4">
              <div role="cell" className="flex flex-1 items-center gap-4">
                <div aria-hidden="true" className="flex-1">
                  <div className="h-3.5 bg-border" style={{ width: weighted ? `${(weight / HEAVIEST) * 100}%` : "100%" }}><div className="h-3.5 bg-brand" style={{ width: `${value}%` }} /></div>
                </div>
                {weighted && <span className="w-11 text-right tabular-nums text-muted-foreground">{weight}%</span>}
              </div>
              <span role="cell" className="w-[4.25rem] shrink-0 whitespace-nowrap text-right text-xl font-semibold tabular-nums">{value}<OutOf100 className="text-base" /></span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
