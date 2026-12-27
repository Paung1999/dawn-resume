import type { MatchProof, ProofPlace, ProofRequirement } from "@/lib/types";

const SECTION_LABELS: Record<string, string> = {
  experience: "work experience",
  projects: "projects",
  skills: "skills list",
  summary: "summary",
  education: "education",
  certifications: "certifications",
  languages: "languages",
  awards: "awards"
};
const SECTION_ORDER = Object.keys(SECTION_LABELS);

export function listWords(words: string[], joiner: "and" | "or") {
  if (words.length < 3) return words.join(` ${joiner} `);
  return `${words.slice(0, -1).join(", ")} ${joiner} ${words.at(-1)}`;
}

const skillsOf = (requirement: ProofRequirement) => requirement.terms.filter((term) => term.isSkill);

/** Skills the job line names that the resume doesn't. */
export function missingSkills(requirement: ProofRequirement) {
  return skillsOf(requirement).filter((term) => !term.places.length).map((term) => term.term);
}

/** Positions of the resume lines that prove a requirement. Everyday words the line shares with a resume aren't proof. */
export function proofPlaces(requirement: ProofRequirement) {
  if (requirement.status === "unclear") return [];
  return [...new Set(skillsOf(requirement).flatMap((term) => term.places))].sort((left, right) => left - right);
}

function whereFound(places: ProofPlace[]) {
  const phrases = SECTION_ORDER.filter((section) => places.some((place) => place.section === section)).map((section) => {
    const withNumber = places.some((place) => place.section === section && place.hasNumber);
    return `${SECTION_LABELS[section]}${withNumber ? " (next to a number)" : ""}`;
  });
  return phrases.length ? `in your ${listWords(phrases, "and")}` : "in your resume";
}

/** One or two sentences on why a requirement got its status. */
export function explainRequirement(requirement: ProofRequirement, places: ProofPlace[]) {
  const found = proofPlaces(requirement).map((position) => places[position]).filter(Boolean);
  const missing = missingSkills(requirement);
  const where = `Found ${whereFound(found)}.`;
  if (requirement.status === "found") return where;

  const notFound = `Not found: ${missing.join(", ")}.`;
  if (requirement.status === "partly") return `${where} ${notFound}`;
  if (requirement.importance === "required") return `${notFound} It is required, so close this gap first, if you have it.`;
  if (requirement.importance === "preferred") return `${notFound} It is only nice to have, so it costs less.`;
  return `${notFound} Add it only if it is true for you.`;
}

export function groupRequirements({ requirements }: MatchProof) {
  const judged = requirements.filter((requirement) => requirement.status !== "unclear");
  const needed = judged.filter((requirement) => requirement.importance !== "preferred");
  const unclear = requirements.filter((requirement) => requirement.status === "unclear");
  return {
    needed,
    niceToHave: judged.filter((requirement) => requirement.importance === "preferred"),
    unclear,
    found: needed.filter((requirement) => requirement.status === "found").length,
    partly: needed.filter((requirement) => requirement.status === "partly").length,
    /** A found count would mislead when dawn could judge fewer lines than it had to skip. */
    mostlyUnclear: unclear.length > judged.length
  };
}

/**
 * The gap to close first: required before other lines, and wholly missing before partly found. Skills the AI review
 * recognized are not gaps.
 */
export function firstGap(proof: MatchProof, matchedKeywords: string[]) {
  const matched = new Set(matchedKeywords.map((term) => term.toLowerCase()));
  const rank = (requirement: ProofRequirement) => (requirement.importance === "required" ? 0 : 2) + (requirement.status === "missing" ? 0 : 1);
  return groupRequirements(proof).needed
    .map((requirement) => ({ requirement, skills: missingSkills(requirement).filter((term) => !matched.has(term.toLowerCase())) }))
    .filter(({ skills }) => skills.length > 0)
    .sort((left, right) => rank(left.requirement) - rank(right.requirement))[0];
}

export type TextPart = { text: string; place?: number };

/** Splits the resume text into lines, and each line into plain and highlighted parts. */
export function splitByProof(text: string, places: ProofPlace[], highlighted: Set<number>): TextPart[][] {
  const marks = places
    .map((place, position) => ({ ...place, position }))
    .filter(({ position }) => highlighted.has(position))
    .sort((left, right) => left.start - right.start);
  let offset = 0;
  return text.split("\n").map((line) => {
    const start = offset;
    const end = start + line.length;
    offset = end + 1;
    const parts: TextPart[] = [];
    let at = start;
    for (const mark of marks) {
      if (mark.start < at || mark.end > end) continue;
      if (mark.start > at) parts.push({ text: text.slice(at, mark.start) });
      parts.push({ text: text.slice(mark.start, mark.end), place: mark.position });
      at = mark.end;
    }
    if (at < end) parts.push({ text: text.slice(at, end) });
    return parts;
  });
}
