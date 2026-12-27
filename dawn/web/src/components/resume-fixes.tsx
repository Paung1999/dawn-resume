import { useMemo, useRef, useState } from "react";
import type { Fix } from "@/lib/resume-report";
import { ResumeTextPaper } from "@/components/resume-text-paper";
import { Button } from "@/components/ui/button";

const FIRST_COUNT = 4;

/** What to improve, beside the resume with the lines in question marked. */
export function ResumeFixes({ fixes, resumeText, lines }: { fixes: Fix[]; resumeText?: string; lines: Array<{ start: number; end: number }> }) {
  const [showAll, setShowAll] = useState(false);
  const paperRef = useRef<HTMLDivElement>(null);
  const isMarked = fixes.some((fix) => fix.marked);
  const shown = useMemo(() => new Set(isMarked ? lines.keys() : []), [isMarked, lines]);

  function showMarks() {
    const paper = paperRef.current;
    const mark = paper?.querySelector("mark");
    if (!paper || !mark) return;
    // On wide screens the resume scrolls in its own frame; on phones the page does.
    if (paper.scrollHeight > paper.clientHeight) paper.scrollTop += mark.getBoundingClientRect().top - paper.getBoundingClientRect().top - paper.clientHeight / 3;
    else mark.scrollIntoView({ block: "center" });
    paper.focus({ preventScroll: true });
  }

  return (
    <section aria-labelledby="fixes-heading" className="-mx-5 bg-secondary px-5 py-8 sm:-mx-8 sm:px-8 sm:py-12">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-14">
        <div>
          <h2 id="fixes-heading" className="text-[1.375rem] font-semibold leading-tight">{fixes.length ? "Fix these first" : "Nothing to fix"}</h2>
          {fixes.length ? (
            <ol className="mt-3.5 border-t border-foreground">
              {(showAll ? fixes : fixes.slice(0, FIRST_COUNT)).map((fix) => (
                <li key={fix.id} className="border-b border-panel-line py-[1.125rem]">
                  <h3 className="break-words text-lg font-semibold leading-snug">{fix.title}</h3>
                  <p className="mt-1 max-w-[50ch] break-words text-subtle">{fix.detail}</p>
                  {fix.marked && resumeText && (
                    <button type="button" onClick={showMarks} className="mt-1 inline-flex min-h-11 items-center rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <span className="border-b-2 border-fix-line bg-fix-soft px-[3px] py-0.5 text-slate-900">Marked on your resume</span>
                    </button>
                  )}
                </li>
              ))}
            </ol>
          ) : <p className="mt-1.5 max-w-[50ch] text-muted-foreground">Every check passed. Compare it with a job next, to see how well it fits.</p>}
          {fixes.length > FIRST_COUNT && <Button type="button" variant="outline" className="mt-5" aria-expanded={showAll} onClick={() => setShowAll((value) => !value)}>{showAll ? "Show fewer" : `Show all ${fixes.length}`}</Button>}
        </div>
        {resumeText && (
          <ResumeTextPaper
            ref={paperRef}
            label={isMarked ? "Your resume, with lines to improve marked" : "Your resume"}
            text={resumeText}
            places={lines}
            shown={shown}
            markClass={() => "bg-fix-soft shadow-[inset_0_-2px_0_hsl(var(--fix-line))]"}
          />
        )}
      </div>
    </section>
  );
}
