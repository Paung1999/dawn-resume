import { looksLikeTitleLine, parseResume, type ResumeSection } from "../resumeFile/sections";
import { buildIndex, indexHas, isContentWord, parseJob, stemKey, type JobLine, type KeywordImportance } from "./scoring";

/**
 * Which resume lines support each line of a job post. Uses the same matching rules as the score and never
 * changes it. See docs/features/ats-checker.md.
 */
export type ProofStatus = "found" | "partly" | "missing" | "unclear";

export type ProofRequirement = {
  /** Copied from the job post, which can be edited after the check. */
  text: string;
  importance: KeywordImportance;
  status: ProofStatus;
  /** `places` are positions in MatchProof.places; empty means the term was not found. */
  /** `isSkill` terms decide the status; the others are ordinary words the line also uses. */
  terms: Array<{ term: string; isSkill: boolean; places: number[] }>;
};

/** One resume line, as a character range in the checked version's plainText. Versions never change. */
export type ProofPlace = { start: number; end: number; section: ResumeSection | null; hasNumber: boolean };

export type MatchProof = { version: 1; requirements: ProofRequirement[]; places: ProofPlace[] };

export const MAX_REQUIREMENTS = 40;
export const MAX_REQUIREMENT_LENGTH = 300;
export const MAX_PLACES_PER_TERM = 5;

const IMPORTANCE_RANK: Record<KeywordImportance, number> = { required: 0, general: 1, preferred: 2 };
const EXAMPLES = /\b(?:such as|for example|e\.?g\b\.?|(?<!would )like)/;

const isWork = (section: ResumeSection | null) => section === "experience" || section === "projects";

/** A measurable result, not a year, a date or a name such as "HTML5". */
function hasResultNumber(text: string) {
  if ((text.match(/\S+/g) ?? []).length < 5 || looksLikeTitleLine(text)) return false;
  return /(?<![a-z\d])\d/i.test(text.replace(/\b(?:\d{1,2}[./-])?(?:19|20)\d{2}\b/g, ""));
}

/** Finds each resume line in the original text. Lines come out of parseResume in order, as exact copies. */
function locateLines(resumeText: string) {
  let from = 0;
  return parseResume(resumeText).lines.map(({ text, section }): ProofPlace & { text: string } => {
    let start = resumeText.indexOf(text, from);
    // Skip a hit inside a longer word, so a short line isn't placed in the heading above it.
    for (let next = start; next >= 0; next = resumeText.indexOf(text, next + 1)) {
      const around = [resumeText.slice(next - 1, next) + text[0], text.at(-1) + resumeText.slice(next + text.length, next + text.length + 1)];
      if (!around.some((pair) => /^[\p{L}\p{N}]{2}$/u.test(pair))) {
        start = next;
        break;
      }
    }
    from = start + text.length;
    return { text, start, end: from, section, hasNumber: isWork(section) && hasResultNumber(text) };
  });
}

/** Where the examples after "such as" stop: at the bracket around them, or at the end of that part of the line. */
function endOfExamples(text: string, from: number) {
  const inBrackets = text.lastIndexOf("(", from) > text.lastIndexOf(")", from);
  const end = text.indexOf(inBrackets ? ")" : ";", from);
  return end < 0 ? text.length : end;
}

/**
 * The things named after "such as", by key: { "mui": "mui", "redux toolkit": "redux toolkit" }. The job post says they
 * are what it means, so they count as skills even when dawn's own list doesn't have them.
 */
function namedExamples(examples: string) {
  const names = new Map<string, string>();
  for (const item of examples.replace(EXAMPLES, "").split(/[,()/:]|\bor\b|\band\b/)) {
    const name = item.trim().replace(/[.!?]+$/, "");
    const words = name.split(" ");
    if (words.length <= 3 && words.every(isContentWord) && !/\b(?:similar|others?|related|any|etc)\b/.test(name)) names.set(stemKey(name), name);
  }
  return names;
}

/** Splits a line into skills that must each be found, and groups where any one is enough: "Go or TypeScript". */
function readSkills(line: JobLine, known: string[]) {
  const choices: string[] = [];
  const names = new Map<string, string>();
  const addChoices = (text: string) => choices.push(...text.split(/[;()]|\band\b/).filter((piece) => /\bor\b/.test(piece)));

  let rest = line.text.replace(/\band\s*\/\s*or\b/g, "or").replace(/\bor (?:more|above|higher|greater|over)\b/g, " ");
  for (let match = EXAMPLES.exec(rest); match; match = EXAMPLES.exec(rest)) {
    const end = endOfExamples(rest, match.index);
    const examples = rest.slice(match.index, end);
    // The examples stand for the words just before them: "SQL, and frameworks such as React".
    const category = rest.slice(0, match.index).split(/[,;()]|\band\b/).filter((piece) => piece.trim()).at(-1) ?? "";
    addChoices(rest.slice(0, rest.lastIndexOf(category, match.index)));
    choices.push(`${category} ${examples}`);
    for (const [key, name] of namedExamples(examples)) names.set(key, name);
    rest = rest.slice(end);
  }
  addChoices(rest);

  const skills = [...new Set([...known, ...names.keys()])];
  const indexes = choices.map((choice) => buildIndex([choice]));
  const groups = indexes.map((index) => skills.filter((key) => indexHas(index, key))).filter((group) => group.length > 0);
  const grouped = new Set(groups.flat());
  return { names, skills: new Set(skills), groups: [...groups, ...skills.filter((key) => !grouped.has(key)).map((key) => [key])] };
}

/** Puts back together the lines that scoring reads as two because of the full stops in "e.g.". */
function joinExamples(lines: JobLine[]) {
  const joined: JobLine[] = [];
  for (const line of lines) {
    if (!line.lead) {
      joined.push(line);
      continue;
    }
    // The first half is absent when it named nothing to look for.
    const first = joined.at(-1)?.source === line.lead.source ? joined.pop() : undefined;
    joined.push({
      source: `${line.lead.source} ${line.source}`,
      text: `${line.lead.text} ${line.text}`,
      importance: first && IMPORTANCE_RANK[first.importance] < IMPORTANCE_RANK[line.importance] ? first.importance : line.importance,
      keys: [...new Set([...(first?.keys ?? []), ...line.keys])]
    });
  }
  return joined;
}

/** The lines worth keeping for one term: work first, but always one skills-list line. */
function choosePlaces(hits: number[], places: ProofPlace[]) {
  if (hits.length <= MAX_PLACES_PER_TERM) return hits;
  const ordered = [...hits.filter((hit) => isWork(places[hit].section)), ...hits.filter((hit) => !isWork(places[hit].section))];
  const kept = ordered.slice(0, MAX_PLACES_PER_TERM);
  const listed = hits.find((hit) => places[hit].section === "skills");
  if (listed !== undefined && !kept.some((hit) => places[hit].section === "skills")) kept[kept.length - 1] = listed;
  return kept.sort((left, right) => left - right);
}

function shorten(text: string) {
  const clean = text.replace(/^[\u2500-\u2BFF\s]+/, "");
  return clean.length > MAX_REQUIREMENT_LENGTH ? clean.slice(0, MAX_REQUIREMENT_LENGTH - 1).trimEnd() + "…" : clean;
}

export function buildMatchProof(resumeText: string, jobDescriptionText: string): MatchProof {
  const job = parseJob(jobDescriptionText);
  const keywords = new Map(job.keywords.map((keyword) => [keyword.key, keyword]));
  const lines = locateLines(resumeText);
  const lineIndexes = lines.map((line) => buildIndex([line.text]));
  const hits = new Map<string, number[]>();
  const hitsFor = (key: string) => {
    let found = hits.get(key);
    if (!found) {
      found = choosePlaces(lineIndexes.flatMap((index, position) => indexHas(index, key) ? [position] : []), lines);
      hits.set(key, found);
    }
    return found;
  };
  const isFound = (key: string) => hitsFor(key).length > 0;

  const seen = new Set<string>();
  const jobLines = joinExamples(job.lines)
    .filter((line) => !seen.has(line.text) && Boolean(seen.add(line.text)))
    .map((line, order) => ({ line, order }))
    .sort((left, right) => IMPORTANCE_RANK[left.line.importance] - IMPORTANCE_RANK[right.line.importance] || left.order - right.order)
    .slice(0, MAX_REQUIREMENTS)
    .sort((left, right) => left.order - right.order)
    .map(({ line }) => line);

  const usedLines = new Map<number, number>();
  const places: ProofPlace[] = [];
  const placeOf = (position: number) => {
    let saved = usedLines.get(position);
    if (saved === undefined) {
      const { start, end, section, hasNumber } = lines[position];
      saved = places.push({ start, end, section, hasNumber }) - 1;
      usedLines.set(position, saved);
    }
    return saved;
  };

  const requirements = jobLines.map((line): ProofRequirement => {
    const { names, skills, groups } = readSkills(line, line.keys.filter((key) => keywords.get(key)!.isSkill));
    const met = groups.filter((group) => group.some(isFound));
    const unmet = new Set(groups.filter((group) => !group.some(isFound)).flat());
    // Once one choice is found the others aren't gaps, so they are left out.
    const notNeeded = new Set(met.flat().filter((key) => !isFound(key) && !unmet.has(key)));
    return {
      text: shorten(line.source),
      importance: line.importance,
      status: !groups.length ? "unclear" : met.length === groups.length ? "found" : met.length ? "partly" : "missing",
      terms: [...new Set([...line.keys, ...skills])].filter((key) => !notNeeded.has(key)).map((key) => ({
        term: keywords.get(key)?.term ?? names.get(key)!,
        isSkill: skills.has(key),
        places: hitsFor(key).map(placeOf)
      }))
    };
  });

  return { version: 1, requirements, places };
}
