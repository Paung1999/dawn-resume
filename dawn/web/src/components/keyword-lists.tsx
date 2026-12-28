import type { Analysis } from "@/lib/types";

type KeywordImportance = { term: string; importance: "required" | "general" | "preferred"; matched: boolean };

/** Reads the keyword importance saved by scoring v2. Older analyses have none. */
function keywordImportanceOf(metadata: Analysis["aiMetadataJson"]): KeywordImportance[] {
  const value = metadata?.keywordImportance;
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is KeywordImportance =>
    typeof item === "object" && item !== null &&
    typeof item.term === "string" && typeof item.matched === "boolean" &&
    (item.importance === "required" || item.importance === "general" || item.importance === "preferred")
  );
}

/** Missing keywords, with the ones the job requires apart. A term the AI reported as matched is never shown as missing. */
function orderMissingKeywords(data: Analysis) {
  const matched = new Set((data.matchedKeywordsJson ?? []).map((keyword) => keyword.toLowerCase()));
  const required = keywordImportanceOf(data.aiMetadataJson)
    .filter((keyword) => keyword.importance === "required" && !keyword.matched && !matched.has(keyword.term.toLowerCase()))
    .map((keyword) => keyword.term);
  const requiredSet = new Set(required.map((keyword) => keyword.toLowerCase()));
  const other = (data.missingKeywordsJson ?? []).filter((keyword) => !requiredSet.has(keyword.toLowerCase()));
  return { required, other };
}

function Group({ title, terms, empty }: { title: string; terms: string[]; empty?: string }) {
  if (!terms.length && !empty) return null;
  return (
    <div>
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-1 break-words text-muted-foreground">{terms.length ? terms.join(", ") : empty}</p>
    </div>
  );
}

/** For checks with no saved proof: the keywords, without where they are. */
export function KeywordLists({ analysis }: { analysis: Analysis }) {
  const missing = orderMissingKeywords(analysis);
  return (
    <section aria-labelledby="keywords-heading" className="-mx-5 bg-secondary px-5 py-8 sm:-mx-8 sm:px-8 sm:py-12">
      <h2 id="keywords-heading" className="text-[1.375rem] font-semibold leading-tight">Keywords</h2>
      {!analysis.proofJson && <p className="mt-1 max-w-[60ch] text-muted-foreground">This check was made before dawn saved where each match is. Check again to see it.</p>}
      <div className="mt-5 grid gap-6 lg:grid-cols-2 lg:gap-14">
        <Group title="Found" terms={analysis.matchedKeywordsJson ?? []} empty="No keywords were found." />
        <div className="space-y-6">
          <Group title="Missing, required by the job" terms={missing.required} />
          <Group title={missing.required.length ? "Also missing" : "Missing"} terms={missing.other} empty={missing.required.length ? undefined : "No obvious gaps found."} />
          {(missing.required.length > 0 || missing.other.length > 0) && <p className="text-muted-foreground">Only add these if they are true for you.</p>}
        </div>
      </div>
    </section>
  );
}
