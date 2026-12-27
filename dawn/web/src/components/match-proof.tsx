import { useEffect, useId, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { MatchProof, ProofRequirement } from "@/lib/types";
import { explainRequirement, firstGap, groupRequirements, listWords, proofPlaces, splitByProof } from "@/lib/match-proof";
import { Button } from "@/components/ui/button";

const STATUS: Record<ProofRequirement["status"], { label: string; className: string }> = {
  found: { label: "Found", className: "text-brand" },
  partly: { label: "Partly found", className: "text-foreground" },
  missing: { label: "Missing", className: "text-warning" },
  unclear: { label: "Can't tell", className: "text-muted-foreground" }
};

const HEADING = /^(professional |career |executive |work |relevant |technical |core |key |personal )?(summary|profile|objective|experience|employment|work history|projects|skills|education|certifications?|licenses?|languages|awards|achievements|references|interests|volunteering)( (and|&) [a-z]+)?:?$/i;

/** The checked version's text on white paper, in both themes. */
function ProofPaper({ text, proof, shown, selected }: { text: string; proof: MatchProof; shown: Set<number>; selected: Set<number> }) {
  const lines = useMemo(() => splitByProof(text, proof.places, shown), [text, proof, shown]);
  const nameLine = lines.findIndex((parts) => parts.some((part) => part.text.trim()));
  return (
    <>
      {lines.map((parts, index) => {
        const plain = parts.map((part) => part.text).join("").trim();
        if (!plain) return <div key={index} className="h-3" />;
        const content = parts.map((part, position) => part.place === undefined ? part.text : (
          <mark
            key={position}
            data-selected={selected.has(part.place) || undefined}
            className={cn("-mx-[3px] box-decoration-clone px-[3px] py-0.5 text-slate-900", selected.has(part.place) ? "bg-proof shadow-[inset_0_-2px_0_#137169]" : "bg-proof-soft")}
          >{part.text}</mark>
        ));
        if (index === nameLine && plain.length <= 60) return <p key={index} className="text-[1.75rem] font-bold leading-tight tracking-tight text-slate-900">{content}</p>;
        if (HEADING.test(plain)) return <p key={index} className="mb-1.5 mt-2 border-b border-slate-900 pb-1 font-bold text-slate-900">{content}</p>;
        return <p key={index} className={/^\s*[•▪●◦*-]/.test(plain) ? "pl-4 -indent-3" : undefined}>{content}</p>;
      })}
    </>
  );
}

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
          <li key={index} className={cn("border-b border-panel-line", open && "bg-card")}>
            <button
              type="button"
              aria-expanded={open}
              aria-controls={open ? `${id}-${index}` : undefined}
              onClick={() => onSelect(requirement)}
              className="flex min-h-[3.25rem] w-full items-baseline justify-between gap-4 px-3 py-3 text-left hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <span className={cn("min-w-0 break-words", open && "font-semibold")}>{requirement.text}</span>
              <span className={cn("shrink-0 whitespace-nowrap text-[0.9375rem]", STATUS[requirement.status].className)}>{STATUS[requirement.status].label}</span>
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
    <section aria-labelledby="requirements-heading" className="-mx-5 bg-secondary px-5 py-8 sm:-mx-8 sm:px-8 sm:py-12">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-14">
        <div>
          <h2 id="requirements-heading" className="text-[1.375rem] font-semibold leading-tight">
            {groups.mostlyUnclear || !groups.needed.length
              ? `dawn could judge ${rows.length} of ${proof.requirements.length} lines in this job post`
              : `${groups.found} of ${groups.needed.length} ${groups.needed.length === 1 ? "requirement" : "requirements"} found`}
          </h2>
          <p className="mt-1 text-muted-foreground">
            {groups.mostlyUnclear && "The others name no skill it knows, so read them yourself. "}
            {!groups.mostlyUnclear && groups.partly > 0 && `${groups.partly} partly found. `}
            {rows.length > 0 && "Choose one to see where."}
          </p>

          {groups.needed.length > 0 && <><h3 className="mb-2 mt-5 font-semibold">Requirements</h3><RequirementList rows={groups.needed} selected={selected} onSelect={setChosen} proof={proof} onShow={showInResume} /></>}
          {groups.niceToHave.length > 0 && <><h3 className="mb-2 mt-6 font-semibold">Nice to have</h3><RequirementList rows={groups.niceToHave} selected={selected} onSelect={setChosen} proof={proof} onShow={showInResume} /></>}
          {groups.unclear.length > 0 && (
            <details className="mt-6" open={groups.mostlyUnclear}>
              <summary className="min-h-11 cursor-pointer py-2.5 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{groups.unclear.length} {groups.unclear.length === 1 ? "line" : "lines"} dawn can't judge</summary>
              <p className="text-muted-foreground">Not counted above. Check these yourself.</p>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                {groups.unclear.map((requirement, index) => <li key={index} className="break-words">{requirement.text}</li>)}
              </ul>
            </details>
          )}

          {gap && (
            <div className="mt-7 border-t border-foreground pt-5">
              <h2 className="text-[1.375rem] font-semibold leading-tight">Fix this first</h2>
              <p className="mt-1.5 max-w-[48ch] break-words">
                {gap.requirement.importance === "required" ? "The job requires" : "The job asks for"} “{gap.requirement.text.replace(/[.,;:]+$/, "")}”, but dawn couldn't find {listWords(gap.skills, "or")}. If you have {gap.skills.length === 1 ? "it, add it" : "any of them, add those"} with “{fix}”. If you haven't, leave {gap.skills.length === 1 ? "it" : "them"} out.
              </p>
            </div>
          )}
          <p className="mt-6 max-w-[52ch] text-[0.9375rem] text-muted-foreground">dawn finds these by matching words.{usedAi && " The AI review is part of the score and can count more than is shown here."}</p>
        </div>

        <div
          ref={paperRef}
          role="region"
          aria-label="Your resume, with proof highlighted"
          tabIndex={0}
          className="min-w-0 break-words bg-white [color-scheme:light] p-6 font-[Inter,Arial,sans-serif] text-sm leading-[1.6] text-slate-800 shadow-xl shadow-slate-900/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-10 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7.5rem)] lg:overflow-y-auto"
        >
          <ProofPaper text={resumeText} proof={proof} shown={shown} selected={selectedPlaces} />
        </div>
      </div>
    </section>
  );
}
