import { useEffect, useId, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { MatchProof, ProofRequirement } from "@/lib/types";
import { explainRequirement, firstGap, groupRequirements, listWords, proofHeadline, proofPlaces } from "@/lib/match-proof";
import { Dee } from "@/components/dee";
import { SECTION_TITLE } from "@/components/page-layout";
import { ResumeTextPaper } from "@/components/resume-text-paper";
import { Button } from "@/components/ui/button";

const STATUS: Record<ProofRequirement["status"], { label: string; className: string }> = {
  found: { label: "Found", className: "text-brand" },
  partly: { label: "Partly found", className: "text-foreground" },
  missing: { label: "Missing", className: "text-warning" },
  unclear: { label: "Can't tell", className: "text-muted-foreground" }
};

function RequirementList({ rows, selected, onSelect, proof, onShow }: {
  rows: ProofRequirement[];
  selected?: ProofRequirement;
  onSelect: (requirement: ProofRequirement) => void;
  proof: MatchProof;
  onShow: () => void;
}) {
  const id = useId();
  return (
    <ul className="border-t border-panel-line">
      {rows.map((requirement, index) => {
        const open = requirement === selected;
        return (
          <li key={index} className={cn("border-b border-panel-line", open && "bg-secondary")}>
            <button
              type="button"
              aria-expanded={open}
              aria-controls={open ? `${id}-${index}` : undefined}
              onClick={() => onSelect(requirement)}
              className="flex min-h-[3.25rem] w-full items-baseline justify-between gap-4 px-3 py-3 text-left hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <span className={cn("min-w-0 break-words", open && "font-semibold")}>{requirement.text}</span>
              <span className={cn("shrink-0 whitespace-nowrap text-[0.9375rem] font-medium", STATUS[requirement.status].className)}>{STATUS[requirement.status].label}</span>
            </button>
            {open && (
              <div id={`${id}-${index}`} className="px-3 pb-4">
                <p className="max-w-[48ch] break-words">{explainRequirement(requirement, proof.places)}</p>
                {proofPlaces(requirement).length > 0 && <Button type="button" variant="outline" className="mt-3 lg:hidden" onClick={onShow}>Show in the resume</Button>}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Each requirement of the job, and the resume lines that support it. */
export function MatchProofSection({ proof, resumeText, matchedKeywords, usedAi, fix }: {
  proof: MatchProof;
  resumeText: string;
  matchedKeywords: string[];
  usedAi: boolean;
  /** The button above that lets the person add what is missing. */
  fix: string;
}) {
  const groups = useMemo(() => groupRequirements(proof), [proof]);
  const rows = [...groups.needed, ...groups.niceToHave];
  const [chosen, setChosen] = useState<ProofRequirement>();
  const selected = chosen && rows.includes(chosen) ? chosen : rows.find((row) => row.status === "found") ?? rows[0];
  const shown = useMemo(() => new Set(proof.requirements.flatMap(proofPlaces)), [proof]);
  const selectedPlaces = useMemo(() => new Set(selected ? proofPlaces(selected) : []), [selected]);
  const gap = firstGap(proof, matchedKeywords);
  const gapText = gap?.requirement.text.replace(/[.,;:]+$/, "");
  const allFound = !groups.mostlyUnclear && groups.needed.length > 0 && groups.found === groups.needed.length;
  const paperRef = useRef<HTMLDivElement>(null);

  // Beside the list, the resume scrolls in its own frame, so bring the chosen lines into it without moving the page.
  useEffect(() => {
    const paper = paperRef.current;
    const mark = chosen && paper?.querySelector<HTMLElement>("mark[data-selected]");
    if (!paper || !mark || paper.scrollHeight <= paper.clientHeight) return;
    const top = mark.getBoundingClientRect().top - paper.getBoundingClientRect().top;
    if (top < 0 || top > paper.clientHeight - 48) paper.scrollTop += top - paper.clientHeight / 3;
  }, [chosen]);

  const showInResume = () => paperRef.current?.querySelector("mark[data-selected]")?.scrollIntoView({ block: "center" });

  return (
    <section aria-labelledby="proof-heading">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-12 bg-secondary px-5 sm:px-10 md:grid-cols-[14rem_minmax(0,1fr)]">
        <div className="py-8 md:order-last md:self-center">
          <h2 id="proof-heading" className="max-w-[46rem] text-balance break-words text-2xl font-semibold leading-tight tracking-tight sm:text-[1.75rem]">{proofHeadline(proof, gap)}</h2>
          <p className="mt-2 max-w-[62ch] break-words text-lg leading-relaxed text-muted-foreground">
            {gap
              ? <>{gap.requirement.importance === "required" ? "The job requires" : "The job asks for"} “{gapText}”, but dawn couldn't find {gapText === gap.skills[0] ? "it" : listWords(gap.skills, "or")}. If you have {gap.skills.length === 1 ? "it, add it" : "any of them, add those"} with “{fix}”. If you haven't, leave {gap.skills.length === 1 ? "it" : "them"} out.</>
              : groups.mostlyUnclear ? "The others name no skill it knows, so read them yourself."
                : "Choose a requirement to see where it is in your resume."}
          </p>
        </div>
        <Dee pose={allFound ? "found" : gap ? "missing" : "reading"} className="mx-auto w-44 self-end md:mt-8 md:w-full" />
      </div>

      <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,9fr)] lg:gap-14">
        <div>
          {groups.needed.length > 0 && <><h2 className={SECTION_TITLE}>Requirements</h2><p className="mb-3 mt-1 text-muted-foreground">{groups.partly > 0 && `${groups.partly} partly found. `}Choose one to see where.</p><RequirementList rows={groups.needed} selected={selected} onSelect={setChosen} proof={proof} onShow={showInResume} /></>}
          {groups.niceToHave.length > 0 && <><h2 className={cn(SECTION_TITLE, "mb-3", groups.needed.length > 0 && "mt-9")}>Nice to have</h2><RequirementList rows={groups.niceToHave} selected={selected} onSelect={setChosen} proof={proof} onShow={showInResume} /></>}
          {groups.unclear.length > 0 && (
            <details className="mt-6" open={groups.mostlyUnclear}>
              <summary className="min-h-11 cursor-pointer py-2.5 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{groups.unclear.length} {groups.unclear.length === 1 ? "line" : "lines"} dawn can't judge</summary>
              <p className="text-muted-foreground">Not counted above. Check these yourself.</p>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                {groups.unclear.map((requirement, index) => <li key={index} className="break-words">{requirement.text}</li>)}
              </ul>
            </details>
          )}

          <p className="mt-6 max-w-[52ch] text-[0.9375rem] text-muted-foreground">dawn finds these by matching words.{usedAi && " The AI review is part of the score and can count more than is shown here."}</p>
        </div>

        <div className="min-w-0 bg-secondary p-4 sm:p-8">
        <ResumeTextPaper
          ref={paperRef}
          label="Your resume, with proof highlighted"
          text={resumeText}
          places={proof.places}
          shown={shown}
          selected={selectedPlaces}
          markClass={(isSelected) => isSelected ? "bg-proof shadow-[inset_0_-2px_0_hsl(var(--proof-line))]" : "bg-proof-soft"}
        />
        </div>
      </div>
    </section>
  );
}
