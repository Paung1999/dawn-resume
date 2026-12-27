// Reads plain resume or job text into lines and recognizes common resume section headings.
// Shared by job-match scoring and the uploaded-resume importer.

export type SourceLine = { text: string; bulleted: boolean };

const BULLET_CHARS = /[•▪●◦■□►‣∙·➢➤❖◆♦✓✔]/;
const DASH_SEPARATOR = /\s[*–—-]\s/;
const LEADING_MARKERS = /^[\s*>–—-]+/;
const BULLET_START = /^\s*(?:[•▪●◦■□►‣∙·➢➤❖◆♦✓✔*>]|[-–—](?=\s))/;

/**
 * Splits text into non-empty lines, also breaking on bullet characters. A line is "bulleted" when it
 * began with a bullet marker or was split off a bullet character.
 *
 * `splitDashes` also breaks on " - " / " – " separators. Scoring wants that (it treats each clause on
 * its own); the importer does not, because "Accountant – Acme Ltd" is one job header.
 */
export function readLines(text: string, options: { splitDashes?: boolean } = {}): SourceLine[] {
  const lines: SourceLine[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const startsWithBullet = BULLET_START.test(rawLine);
    rawLine.split(BULLET_CHARS).forEach((bulletPiece, bulletIndex) => {
      const pieces = options.splitDashes ? bulletPiece.split(DASH_SEPARATOR) : [bulletPiece];
      for (const piece of pieces) {
        const cleaned = piece.replace(LEADING_MARKERS, "").trim();
        if (cleaned) lines.push({ text: cleaned, bulleted: startsWithBullet || bulletIndex > 0 });
      }
    });
  }
  return lines;
}

/** Splits text into line strings, breaking on bullets and dash separators. */
export function splitLines(text: string) {
  return readLines(text, { splitDashes: true }).map((line) => line.text);
}

/** Returns a cleaned-up version of a short line so it can be compared against heading patterns. */
export function headingKey(line: string) {
  if (line.length > 60) return null;
  const key = line.toLowerCase().replace(/[’']/g, "").replace(/[^a-z& ]+/g, " ").replace(/\s+/g, " ").trim();
  if (!key || key.split(" ").length > 7) return null;
  return key;
}

/** Splits "Heading: rest of line" into its parts; returns null when the line has no colon. */
export function splitAtColon(line: string) {
  const colon = line.indexOf(":");
  if (colon <= 0) return null;
  return { head: line.slice(0, colon), rest: line.slice(colon + 1).trim() };
}

export type ResumeSection =
  | "summary" | "experience" | "projects" | "skills" | "education"
  | "certifications" | "languages" | "awards";

const RESUME_HEADINGS: Array<[ResumeSection, RegExp]> = [
  ["summary", /^((professional|career|executive) )?(summary|profile|objective)$|^about me$/],
  ["experience", /^((professional|work|relevant|employment|career) )?(experience|history)$|^employment( history)?$/],
  ["projects", /^((key|selected|personal|academic) )?projects$/],
  ["skills", /^((technical|core|key|professional) )?(skills|competencies|technologies|expertise)$|^skills (and|&) (tools|technologies|competencies|expertise)$|^tools$/],
  ["education", /^education( (and|&) (training|certifications?|qualifications))?$|^academic (background|qualifications)$/],
  ["certifications", /^(certifications?|licenses?|licenses? (and|&) certifications?|certifications? (and|&) licenses?)$/],
  ["languages", /^languages?( skills)?$/],
  ["awards", /^(awards?|honou?rs?|awards? (and|&) honou?rs?|honou?rs? (and|&) awards?|achievements)$/]
];

// The same headings with their spaces removed, for headings whose letters were spread out.
const SQUASHED_HEADINGS = RESUME_HEADINGS.map(([section, pattern]) => [section, new RegExp(pattern.source.replace(/ /g, ""))] as const);

/**
 * Matches headings that design templates letter-space ("W O R K  E X P E R I E N C E", or
 * "C AREER OBJECTIVE" when a PDF splits the first letter off) by comparing letters only. Only short
 * capitalised or letter-spaced lines are compared this way, so ordinary text is not mistaken for one.
 */
function classifySpacedHeading(text: string) {
  const tokens = text.trim().split(/\s+/);
  const letterSpaced = tokens.filter((token) => token.length === 1).length / tokens.length >= 0.6;
  const capitals = /\p{Lu}/u.test(text) && text === text.toUpperCase();
  if (!letterSpaced && !capitals) return null;
  const letters = text.toLowerCase().replace(/[’']/g, "").replace(/[^a-z&]+/g, "");
  if (!letters || letters.length > 40) return null;
  return SQUASHED_HEADINGS.find(([, pattern]) => pattern.test(letters))?.[0] ?? null;
}

export function classifyResumeHeading(text: string): ResumeSection | null {
  const key = headingKey(text);
  const heading = key ? RESUME_HEADINGS.find(([, pattern]) => pattern.test(key))?.[0] : undefined;
  return heading ?? classifySpacedHeading(text);
}

export type ResumeLine = SourceLine & { section: ResumeSection | null };

/**
 * Reads a resume into lines tagged with the section they belong to. Lines before the first heading
 * have `section: null` (usually the name and contact details). "Skills: Excel, SQL" counts as a
 * Skills heading followed by the line "Excel, SQL".
 */
export function parseResume(resumeText: string, options: { splitDashes?: boolean } = { splitDashes: true }) {
  const lines: ResumeLine[] = [];
  const headings = new Set<ResumeSection>();
  let section: ResumeSection | null = null;

  for (const line of readLines(resumeText, options)) {
    const colonParts = splitAtColon(line.text);
    const heading = classifyResumeHeading(colonParts?.head ?? line.text);
    // Inside Skills, "Tools: Git, Jira" is a skill category, not a new Skills heading.
    const isCategoryLine = Boolean(colonParts?.rest) && heading === section;
    if (heading && !isCategoryLine) {
      section = heading;
      headings.add(heading);
      if (colonParts?.rest) lines.push({ text: colonParts.rest, bulleted: line.bulleted, section });
      continue;
    }
    lines.push({ ...line, section });
  }
  return { lines, headings };
}

/** Short lines where most words are capitalized are usually job titles, not sentences. */
export function looksLikeTitleLine(text: string) {
  const words = text.match(/[A-Za-z][A-Za-z'&.-]*/g) ?? [];
  if (!words.length) return true;
  if (words.length > 10) return false;
  const capitalized = words.filter((word) => /^[A-Z]/.test(word)).length;
  return capitalized / words.length >= 0.6;
}

export type LocatedLine = ResumeLine & { start: number; end: number };

/** Reads a resume into lines with their character ranges. Lines come out of parseResume in order, as exact copies. */
export function locateLines(resumeText: string, options?: { splitDashes?: boolean }): LocatedLine[] {
  let from = 0;
  return parseResume(resumeText, options).lines.map((line) => {
    const { text } = line;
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
    return { ...line, start, end: from };
  });
}

/** A number that isn't a year, a date or part of a name such as "HTML5". */
export function hasNumber(text: string) {
  return /(?<![a-z\d])\d/i.test(text.replace(/\b(?:\d{1,2}[./-])?(?:19|20)\d{2}\b/g, ""));
}
