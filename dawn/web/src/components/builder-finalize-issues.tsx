import { useState } from "react";
import { stepTitle } from "@/components/builder-finalize-helpers";
import { TextButton } from "@/components/builder-stage-layout";
import type { BuilderContent, BuilderResumeIssue } from "@/lib/types";

const FIRST_COUNT = 3;
const inWords = (count: number) => ["No", "One", "Two", "Three", "Four", "Five"][count] ?? String(count);

type BuilderFinalizeIssuesProps = {
  issues: BuilderResumeIssue[];
  validationPending: boolean;
  validationError: string | null;
  pageCount: number;
  content: BuilderContent;
  onValidateNow: (content: BuilderContent) => Promise<BuilderResumeIssue[]>;
  onFocusIssue: (issue: BuilderResumeIssue) => void;
};

/** How long the resume is, and what to fix or look at before downloading. */
export function BuilderFinalizeIssues({ issues, validationPending, validationError, pageCount, content, onValidateNow, onFocusIssue }: BuilderFinalizeIssuesProps) {
  const [showAll, setShowAll] = useState(false);
  const errors = issues.filter((issue) => issue.severity === "error");
  const ordered = [...errors, ...issues.filter((issue) => issue.severity !== "error")];
  const status = validationPending ? "Checking it now..."
    : validationError ? "It could not be checked."
      : errors.length ? `${inWords(errors.length)} ${errors.length === 1 ? "thing" : "things"} to fix.`
        : issues.length ? "Ready to download, with something to look at." : "Ready to download.";
  return (
    <>
      <p className="mt-1.5 text-muted-foreground" role="status">About {inWords(pageCount).toLowerCase()} {pageCount === 1 ? "page" : "pages"}. {status}</p>
      {validationError && <><p className="mt-1 text-danger" role="alert">{validationError}</p><TextButton disabled={validationPending} onClick={() => { void onValidateNow(content).catch(() => undefined); }}>Check again</TextButton></>}
      {ordered.length > 0 && (
        <ul className="mt-3 border-t border-foreground">
          {(showAll ? ordered : ordered.slice(0, FIRST_COUNT)).map((issue) => (
            <li key={issue.id} className="border-b border-border pt-2.5">
              <p className="break-words"><span className={issue.severity === "error" ? "font-semibold text-warning" : "font-semibold"}>{issue.severity === "error" ? "Fix: " : "Look at: "}</span>{issue.message}</p>
              <TextButton onClick={() => onFocusIssue(issue)}>Go to {stepTitle(issue.location.step)}</TextButton>
            </li>
          ))}
        </ul>
      )}
      {ordered.length > FIRST_COUNT && <TextButton aria-expanded={showAll} onClick={() => setShowAll((shown) => !shown)}>{showAll ? "Show fewer" : `Show all ${ordered.length}`}</TextButton>}
    </>
  );
}
