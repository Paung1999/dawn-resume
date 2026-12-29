import { capitalize, inWords } from "@/lib/number-words";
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

/** A skill as the job post writes it: "graphql" was found in "GraphQL", so it is shown that way. */
function asWritten(skill: string, requirement: ProofRequirement) {
  const start = requirement.text.toLowerCase().indexOf(skill.toLowerCase());
  return start < 0 ? skill : requirement.text.slice(start, start + skill.length);
}

/**
 * The gap to close first: required before other lines, and wholly missing before partly found. Skills the AI review
 * recognized are not gaps.
 */
export function firstGap(proof: MatchProof, matchedKeywords: string[]) {
  const matched = new Set(matchedKeywords.map((term) => term.toLowerCase()));
  const rank = (requirement: ProofRequirement) => (requirement.importance === "required" ? 0 : 2) + (requirement.status === "missing" ? 0 : 1);
  return groupRequirements(proof).needed
    .map((requirement) => ({ requirement, skills: missingSkills(requirement).filter((term) => !matched.has(term.toLowerCase())).map((term) => asWritten(term, requirement)) }))
    .filter(({ skills }) => skills.length > 0)
    .sort((left, right) => rank(left.requirement) - rank(right.requirement))[0];
}

/** The report's result in one or two sentences, such as "Four of five requirements are proven. GraphQL is the gap." */
export function proofHeadline(proof: MatchProof, gap: ReturnType<typeof firstGap>) {
  const { needed, niceToHave, found, mostlyUnclear } = groupRequirements(proof);
  if (mostlyUnclear || !needed.length) return `dawn could judge ${needed.length + niceToHave.length} of ${proof.requirements.length} lines in this job post`;
  const total = needed.length;
  if (found === total) return total === 1 ? "The one requirement is proven." : `All ${inWords(total)} requirements are proven.`;
  const count = found === 0
    ? total === 1 ? "The one requirement isn't proven yet." : `None of the ${inWords(total)} requirements is proven yet.`
    : `${capitalize(inWords(found))} of ${inWords(total)} requirements ${found === 1 ? "is" : "are"} proven.`;
  // A long list of skills reads better in the text below than in the heading.
  if (!gap || gap.skills.length > 2) return count;
  const skills = capitalize(listWords(gap.skills, "or"));
  return `${count} ${skills} is the ${total - found === 1 ? "gap" : "first gap"}.`;
}
