import {
  ACTION_VERBS,
  KNOWN_PHRASES,
  KNOWN_SKILLS,
  SHORT_TERMS,
  STOP_WORDS,
  TERM_ALIASES,
  WEAK_OPENINGS
} from "./vocabulary";

/**
 * Job-match scoring v2.
 *
 * Compared with v1 it matches multi-word phrases ("machine learning"), treats synonyms as the same
 * term ("JS" = "JavaScript"), weights required job terms above preferred ones, ignores
 * benefits/about-us text, and computes every sub-score from its own signal. There are no free points.
 */
export const SCORING_VERSION = "v2";

export type KeywordImportance = "required" | "general" | "preferred";

export type JobKeyword = {
  /** Text shown to the user. */
  term: string;
  importance: KeywordImportance;
  weight: number;
  isSkill: boolean;
};

export type ScoredKeyword = JobKeyword & { matched: boolean };

export type ScoreBreakdown = {
  keywordAlignment: number;
  skillsEvidence: number;
  achievementsClarity: number;
  structureReadability: number;
  jobCoverage: number;
};

export type AchievementSignals = {
  statements: number;
  withMetrics: number;
  withActionVerbs: number;
  weakOpenings: number;
};

export type DeterministicScoringResult = {
  scoringVersion: string;
  overallScore: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  requiredMissingKeywords: string[];
  keywords: ScoredKeyword[];
  sectionChecks: Record<"contact" | "summary" | "experience" | "education" | "skills", boolean>;
  achievementSignals: AchievementSignals;
  breakdown: ScoreBreakdown;
};

const IMPORTANCE_WEIGHT: Record<KeywordImportance, number> = { required: 3, general: 2, preferred: 1 };
const MAX_JOB_KEYWORDS = 80;
const MAX_MISSING_KEYWORDS = 100;

const OVERALL_WEIGHTS: ScoreBreakdown = {
  keywordAlignment: 0.35,
  skillsEvidence: 0.2,
  achievementsClarity: 0.15,
  structureReadability: 0.15,
  jobCoverage: 0.15
};

// ---------------------------------------------------------------------------
// Text normalization
// ---------------------------------------------------------------------------

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
}

const aliasLookup = new Map<string, string>();
for (const [canonical, aliases] of Object.entries(TERM_ALIASES)) {
  for (const alias of aliases) aliasLookup.set(alias, canonical);
}
const aliasPattern = new RegExp(
  "(?<![a-z0-9+#./&])(" +
    [...aliasLookup.keys()].sort((left, right) => right.length - left.length).map(escapeRegExp).join("|") +
    ")(?![a-z0-9+#&]|[./][a-z0-9])",
  "g"
);

function applyAliases(text: string) {
  return text.replace(aliasPattern, (match) => aliasLookup.get(match) ?? match);
}

/** Lowercases one line, unifies punctuation, and rewrites synonyms to their canonical term. */
function normalizeLine(line: string) {
  let text = line
    .toLowerCase()
    .replace(/[‘’ʼ']/g, "")
    .replace(/[‐-―−]/g, "-")
    .replace(/(?<=[a-z0-9])-(?=[a-z0-9])/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  text = applyAliases(text);
  // Split "AI/ML" style pairs into separate terms, but keep "ci/cd" whole.
  text = text.replace(/ci\/cd/g, "\u0000").replace(/([a-z0-9])\/([a-z0-9])/g, "$1 / $2").replace(/\u0000/g, "ci/cd");
  return applyAliases(text);
}

function tokensOf(normalized: string) {
  return (normalized.match(/[a-z0-9][a-z0-9+#.&/]*/g) ?? [])
    .map((token) => token.replace(/[.&/]+$/, ""))
    .filter(Boolean);
}

/** Light plural folding so "reports" matches "report". Only used for comparison, never shown. */
function stem(token: string) {
  if (!/^[a-z]+$/.test(token) || token.length <= 3) return token;
  if (token.length > 4 && token.endsWith("ies")) return token.slice(0, -3) + "y";
  if (/(ss|x|ch|sh)es$/.test(token)) return token.slice(0, -2);
  if (token.endsWith("s") && !/(ss|us|is)$/.test(token)) return token.slice(0, -1);
  return token;
}

function stemKey(text: string) {
  return tokensOf(normalizeLine(text)).map(stem).join(" ");
}

function isContentWord(token: string) {
  if (STOP_WORDS.has(token) || !/^[a-z]/.test(token)) return false;
  return token.length >= 3 || SHORT_TERMS.has(token);
}

/** Splits text into lines, also breaking on bullet characters. */
function splitLines(text: string) {
  return text
    .split(/\r?\n/)
    .flatMap((line) => line.split(/[•▪●◦■□►‣∙·]|\s[*–—-]\s/))
    .map((line) => line.replace(/^[\s*>–—-]+/, "").trim())
    .filter(Boolean);
}

/** Returns a cleaned-up version of a short line so it can be compared against heading patterns. */
function headingKey(line: string) {
  if (line.length > 60) return null;
  const key = line.toLowerCase().replace(/[’']/g, "").replace(/[^a-z& ]+/g, " ").replace(/\s+/g, " ").trim();
  if (!key || key.split(" ").length > 7) return null;
  return key;
}

/** Splits "Heading: rest of line" into its parts; returns null when the line has no colon. */
function splitAtColon(line: string) {
  const colon = line.indexOf(":");
  if (colon <= 0) return null;
  return { head: line.slice(0, colon), rest: line.slice(colon + 1).trim() };
}

// ---------------------------------------------------------------------------
// Vocabulary lookups (computed once)
// ---------------------------------------------------------------------------

const phraseTable = new Map<string, string>();
for (const phrase of [...KNOWN_PHRASES, ...Object.keys(TERM_ALIASES).filter((term) => term.includes(" "))]) {
  const key = stemKey(phrase);
  if (key.includes(" ")) phraseTable.set(key, phrase);
}
const maxPhraseLength = Math.max(2, ...[...phraseTable.keys()].map((key) => key.split(" ").length));

const skillKeys = new Set<string>([
  ...KNOWN_SKILLS.map(stemKey),
  ...Object.keys(TERM_ALIASES).map(stemKey),
  ...phraseTable.keys()
]);

// ---------------------------------------------------------------------------
// Job description parsing
// ---------------------------------------------------------------------------

type JobContext = KeywordImportance | "ignore";

const PREFERRED_HEADING = /^((preferred|desired|desirable|bonus|additional)( qualifications| skills| experience| requirements)?|nice to haves?|good to haves?|bonus points|pluses|extra credit)$/;
const REQUIRED_HEADING = /^((minimum|basic|required|essential|key|core) )?(qualifications|requirements|skills|skills (and|&) (experience|qualifications)|experience)$|^(required|must haves?|what you(ll)? need|what you bring|what (were|we are) looking for|who you are|you have|your (profile|background|skills))$/;
const GENERAL_HEADING = /^(key )?(responsibilities|duties)$|^(what you(ll| will) do|the role|role overview|about the (role|job|position)|job (description|summary|overview)|overview|your impact|day to day|in this role|the opportunity)$/;
const IGNORE_HEADING = /^(about( [a-z& ]+)?|who we are|our (company|mission|values|culture|team|story)|benefits|perks|perks (and|&) benefits|what we offer|why join( [a-z ]+)?|compensation|salary|pay range|equal (employment )?opportunity|eeo( statement)?|how to apply|location|diversity( (and|&) inclusion)?)$/;

const PREFERRED_CUE = /\b(preferred|nice to have|bonus|a plus|desirable|ideally|advantageous|good to have)\b/;
const REQUIRED_CUE = /\b(required|must|minimum|mandatory|essential|at least)\b/;

function classifyJobHeading(text: string): JobContext | null {
  const key = headingKey(text);
  if (!key) return null;
  if (PREFERRED_HEADING.test(key)) return "preferred";
  if (REQUIRED_HEADING.test(key)) return "required";
  if (GENERAL_HEADING.test(key)) return "general";
  if (IGNORE_HEADING.test(key)) return "ignore";
  return null;
}

type JobKeywordCandidate = JobKeyword & { key: string; count: number; order: number };
type JobLine = { importance: KeywordImportance; keys: string[] };

function jobContentLines(jobText: string) {
  const lines: Array<{ text: string; importance: KeywordImportance }> = [];
  let context: JobContext = "general";

  for (const rawLine of splitLines(jobText)) {
    let content = rawLine;
    const colonParts = splitAtColon(rawLine);
    const headingContext = classifyJobHeading(colonParts?.head ?? rawLine);
    if (headingContext) {
      context = headingContext;
      if (!colonParts?.rest) continue;
      content = colonParts.rest;
    }
    if (context === "ignore") continue;

    // Long paragraphs are split into sentences so each one gets its own importance.
    for (const sentence of content.split(/(?<=[.!?])\s+(?=[A-Z])/)) {
      const normalized = normalizeLine(sentence);
      const importance: KeywordImportance = PREFERRED_CUE.test(normalized)
        ? "preferred"
        : REQUIRED_CUE.test(normalized) ? "required" : context;
      lines.push({ text: normalized, importance });
    }
  }
  return lines;
}

function clausesOf(normalizedLine: string) {
  return normalizedLine
    .split(/[,;:()[\]|"!?]|\.(?=\s|$)/)
    .map(tokensOf)
    .filter((tokens) => tokens.length > 0);
}

function parseJob(jobText: string) {
  const contentLines = jobContentLines(jobText);
  const lineClauses = contentLines.map((line) => clausesOf(line.text));

  // Pass 1: two-word phrases that the posting repeats are likely real requirements.
  const bigramCounts = new Map<string, number>();
  for (const clauses of lineClauses) {
    for (const tokens of clauses) {
      for (let index = 0; index < tokens.length - 1; index += 1) {
        if (!isContentWord(tokens[index]) || !isContentWord(tokens[index + 1])) continue;
        const key = stem(tokens[index]) + " " + stem(tokens[index + 1]);
        bigramCounts.set(key, (bigramCounts.get(key) ?? 0) + 1);
      }
    }
  }
  const repeatedBigrams = new Set([...bigramCounts].filter(([, count]) => count >= 2).map(([key]) => key));

  // Pass 2: read each clause left to right, preferring the longest phrase at each position.
  const candidates = new Map<string, JobKeywordCandidate>();
  const jobLines: JobLine[] = [];
  let order = 0;

  contentLines.forEach((line, lineIndex) => {
    const keys = new Set<string>();
    const add = (key: string, term: string) => {
      keys.add(key);
      const existing = candidates.get(key);
      if (existing) {
        existing.count += 1;
        if (IMPORTANCE_WEIGHT[line.importance] > existing.weight) {
          existing.importance = line.importance;
          existing.weight = IMPORTANCE_WEIGHT[line.importance];
        }
        return;
      }
      candidates.set(key, {
        key,
        term,
        importance: line.importance,
        weight: IMPORTANCE_WEIGHT[line.importance],
        isSkill: skillKeys.has(key),
        count: 1,
        order: order++
      });
    };

    for (const tokens of lineClauses[lineIndex]) {
      const stems = tokens.map(stem);
      let index = 0;
      while (index < tokens.length) {
        let length = Math.min(maxPhraseLength, tokens.length - index);
        for (; length >= 2; length -= 1) {
          const key = stems.slice(index, index + length).join(" ");
          if (phraseTable.has(key) || (length === 2 && repeatedBigrams.has(key))) {
            add(key, phraseTable.get(key) ?? tokens.slice(index, index + length).join(" "));
            break;
          }
        }
        if (length >= 2) {
          index += length;
          continue;
        }
        if (isContentWord(tokens[index])) add(stems[index], tokens[index]);
        index += 1;
      }
    }
    jobLines.push({ importance: line.importance, keys: [...keys] });
  });

  const keywords = [...candidates.values()]
    .sort((left, right) => right.weight - left.weight || right.count - left.count || left.order - right.order)
    .slice(0, MAX_JOB_KEYWORDS);
  const kept = new Set(keywords.map((keyword) => keyword.key));
  for (const line of jobLines) line.keys = line.keys.filter((key) => kept.has(key));

  return { keywords, lines: jobLines.filter((line) => line.keys.length > 0) };
}

/** The keywords dawn reads from a job description, most important first. */
export function extractJobKeywords(jobDescriptionText: string): JobKeyword[] {
  return parseJob(jobDescriptionText).keywords.map(({ term, importance, weight, isSkill }) => ({ term, importance, weight, isSkill }));
}

// ---------------------------------------------------------------------------
// Resume parsing
// ---------------------------------------------------------------------------

type ResumeSection = "summary" | "experience" | "projects" | "skills" | "education" | "certifications";

const RESUME_HEADINGS: Array<[ResumeSection, RegExp]> = [
  ["summary", /^((professional|career|executive) )?(summary|profile|objective)$|^about me$/],
  ["experience", /^((professional|work|relevant|employment|career) )?(experience|history)$|^employment( history)?$/],
  ["projects", /^((key|selected|personal|academic) )?projects$/],
  ["skills", /^((technical|core|key|professional) )?(skills|competencies|technologies|expertise)$|^skills (and|&) (tools|technologies|competencies|expertise)$|^tools$/],
  ["education", /^education( (and|&) (training|certifications?|qualifications))?$|^academic (background|qualifications)$/],
  ["certifications", /^(certifications?|licenses?|licenses? (and|&) certifications?|certifications? (and|&) licenses?)$/]
];

function classifyResumeHeading(text: string): ResumeSection | null {
  const key = headingKey(text);
  if (!key) return null;
  return RESUME_HEADINGS.find(([, pattern]) => pattern.test(key))?.[0] ?? null;
}

type ResumeLine = { text: string; section: ResumeSection | null };

function parseResume(resumeText: string) {
  const lines: ResumeLine[] = [];
  const headings = new Set<ResumeSection>();
  let section: ResumeSection | null = null;

  for (const rawLine of splitLines(resumeText)) {
    const colonParts = splitAtColon(rawLine);
    const heading = classifyResumeHeading(colonParts?.head ?? rawLine);
    if (heading) {
      section = heading;
      headings.add(heading);
      if (colonParts?.rest) lines.push({ text: colonParts.rest, section });
      continue;
    }
    lines.push({ text: rawLine, section });
  }
  return { lines, headings };
}

type TextIndex = { joined: string; lineStems: Array<Set<string>>; stems: Set<string> };

function buildIndex(lines: string[]): TextIndex {
  const stemLists = lines.map((line) => tokensOf(normalizeLine(line)).map(stem));
  return {
    joined: " " + stemLists.map((stems) => stems.join(" ")).join(" | ") + " ",
    lineStems: stemLists.map((stems) => new Set(stems)),
    stems: new Set(stemLists.flat())
  };
}

function indexHas(index: TextIndex, key: string) {
  const parts = key.split(" ");
  if (parts.length === 1) return index.stems.has(key);
  if (index.joined.includes(" " + key + " ")) return true;
  // Two-word terms also match when both words appear on the same line ("managed vendor contracts").
  return parts.length === 2 && index.lineStems.some((stems) => stems.has(parts[0]) && stems.has(parts[1]));
}

// ---------------------------------------------------------------------------
// Sub-scores
// ---------------------------------------------------------------------------

function percent(part: number, whole: number) {
  return whole > 0 ? Math.round(part / whole * 100) : 0;
}

function scoreSkillsEvidence(
  keywords: JobKeywordCandidate[],
  fullIndex: TextIndex,
  experienceIndex: TextIndex | null
) {
  const skills = keywords.filter((keyword) => keyword.isSkill);
  const required = keywords.filter((keyword) => keyword.importance === "required");
  const pool = skills.length ? skills : required.length ? required : keywords.slice(0, 15);
  if (!pool.length) return 0;

  let earned = 0;
  let possible = 0;
  for (const keyword of pool) {
    possible += keyword.weight;
    if (experienceIndex) {
      // Full credit when the skill is shown in work or projects; partial when only listed.
      if (indexHas(experienceIndex, keyword.key)) earned += keyword.weight;
      else if (indexHas(fullIndex, keyword.key)) earned += keyword.weight * 0.6;
    } else if (indexHas(fullIndex, keyword.key)) {
      earned += keyword.weight * 0.8;
    }
  }
  return percent(earned, possible);
}

/** Short lines where most words are capitalized are usually job titles, not achievements. */
function looksLikeTitleLine(text: string) {
  const words = text.match(/[A-Za-z][A-Za-z'&.-]*/g) ?? [];
  if (!words.length) return true;
  if (words.length > 10) return false;
  const capitalized = words.filter((word) => /^[A-Z]/.test(word)).length;
  return capitalized / words.length >= 0.6;
}

function scoreAchievements(lines: ResumeLine[], hasExperienceSection: boolean) {
  const candidates = lines
    .filter((line) => !hasExperienceSection || line.section === "experience" || line.section === "projects")
    .map((line) => line.text)
    .filter((text) => (text.match(/\S+/g) ?? []).length >= 5 && !text.includes("@") && !looksLikeTitleLine(text));

  const signals: AchievementSignals = { statements: candidates.length, withMetrics: 0, withActionVerbs: 0, weakOpenings: 0 };
  if (!candidates.length) return { score: 0, signals };

  let total = 0;
  for (const text of candidates) {
    const lower = text.toLowerCase().trim();
    const firstWord = lower.match(/^[a-z]+/)?.[0] ?? "";
    const weak = WEAK_OPENINGS.test(lower);
    const actionVerb = !weak && (ACTION_VERBS.has(firstWord) || (firstWord.length > 4 && firstWord.endsWith("ed")));
    const metric = /[%$€£]|\d/.test(text.replace(/\b(19|20)\d{2}\b/g, ""));

    if (metric) signals.withMetrics += 1;
    if (actionVerb) signals.withActionVerbs += 1;
    if (weak) signals.weakOpenings += 1;
    total += (metric ? 50 : 0) + (actionVerb ? 35 : 0) + (weak ? 0 : 15);
  }
  return { score: Math.round(total / candidates.length), signals };
}

function scoreStructure(resumeText: string, headings: Set<ResumeSection>) {
  // A phone number needs 9–15 digits, so date ranges such as "2019 - 2021" do not count.
  const phone = (resumeText.match(/\+?\d[\d\s().-]{7,}\d/g) ?? [])
    .some((candidate) => {
      const digits = candidate.replace(/\D/g, "").length;
      return digits >= 9 && digits <= 15;
    });
  const contact = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(resumeText) || phone || /linkedin\.com|github\.com/i.test(resumeText);

  // When no headings were recognized (for example, text extracted without line breaks), fall back to
  // looser keyword checks so the resume is not unfairly scored as having no sections.
  const sectionChecks = headings.size > 0
    ? {
        contact,
        summary: headings.has("summary"),
        experience: headings.has("experience") || headings.has("projects"),
        education: headings.has("education"),
        skills: headings.has("skills")
      }
    : {
        contact,
        summary: /\b(summary|profile|objective)\b/i.test(resumeText),
        experience: /\b(experience|employment|work history)\b/i.test(resumeText),
        education: /\beducation\b/i.test(resumeText),
        skills: /\b(skills|technologies|tools)\b/i.test(resumeText)
      };

  const sectionScore = percent(Object.values(sectionChecks).filter(Boolean).length, Object.keys(sectionChecks).length);
  const wordCount = (resumeText.match(/\S+/g) ?? []).length;
  const lengthScore = wordCount >= 200 && wordCount <= 1000 ? 100
    : (wordCount >= 120 && wordCount < 200) || (wordCount > 1000 && wordCount <= 1400) ? 60
      : 30;

  return { score: Math.round(sectionScore * 0.8 + lengthScore * 0.2), sectionChecks };
}

function scoreJobCoverage(lines: JobLine[], matchedKeys: Set<string>) {
  const core = lines.filter((line) => line.importance !== "preferred");
  const considered = core.length ? core : lines;
  if (!considered.length) return null;
  const covered = considered.filter((line) => {
    const hits = line.keys.filter((key) => matchedKeys.has(key)).length;
    return hits / line.keys.length >= 0.5;
  }).length;
  return percent(covered, considered.length);
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

export function runDeterministicScoring(resumeText: string, jobDescriptionText: string): DeterministicScoringResult {
  const job = parseJob(jobDescriptionText);
  const resume = parseResume(resumeText);

  const fullIndex = buildIndex(resume.lines.map((line) => line.text));
  const experienceLines = resume.lines
    .filter((line) => line.section === "experience" || line.section === "projects")
    .map((line) => line.text);
  const experienceIndex = experienceLines.length ? buildIndex(experienceLines) : null;

  const keywords: ScoredKeyword[] = [];
  const matchedKeys = new Set<string>();
  let matchedWeight = 0;
  let totalWeight = 0;
  for (const keyword of job.keywords) {
    const matched = indexHas(fullIndex, keyword.key);
    totalWeight += keyword.weight;
    if (matched) {
      matchedKeys.add(keyword.key);
      matchedWeight += keyword.weight;
    }
    keywords.push({ term: keyword.term, importance: keyword.importance, weight: keyword.weight, isSkill: keyword.isSkill, matched });
  }

  const keywordAlignment = percent(matchedWeight, totalWeight);
  const skillsEvidence = scoreSkillsEvidence(job.keywords, fullIndex, experienceIndex);
  const achievements = scoreAchievements(resume.lines, experienceIndex !== null);
  const structure = scoreStructure(resumeText, resume.headings);
  const jobCoverage = scoreJobCoverage(job.lines, matchedKeys) ?? keywordAlignment;

  const breakdown: ScoreBreakdown = {
    keywordAlignment,
    skillsEvidence,
    achievementsClarity: achievements.score,
    structureReadability: structure.score,
    jobCoverage
  };
  const overallScore = Math.round(
    (Object.keys(OVERALL_WEIGHTS) as Array<keyof ScoreBreakdown>)
      .reduce((total, key) => total + breakdown[key] * OVERALL_WEIGHTS[key], 0)
  );

  const missing = keywords.filter((keyword) => !keyword.matched);
  return {
    scoringVersion: SCORING_VERSION,
    overallScore,
    matchedKeywords: keywords.filter((keyword) => keyword.matched).map((keyword) => keyword.term),
    missingKeywords: missing.slice(0, MAX_MISSING_KEYWORDS).map((keyword) => keyword.term),
    requiredMissingKeywords: missing.filter((keyword) => keyword.importance === "required").map((keyword) => keyword.term),
    keywords,
    sectionChecks: structure.sectionChecks,
    achievementSignals: achievements.signals,
    breakdown
  };
}
