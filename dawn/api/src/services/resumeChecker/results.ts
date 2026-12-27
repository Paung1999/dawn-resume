import { hasNumber, locateLines, looksLikeTitleLine, type LocatedLine } from "../resumeFile/sections";

const NUMBER_WORD = /\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozens?|hundreds?|thousands?|millions?|half|halved|doubled|tripled|twice)\b/i;
/** "from hours to minutes" is a result without a figure. */
const BEFORE_AND_AFTER = /\bfrom (?:\w+ ){1,3}to \w+/i;
const NOT_A_STATEMENT = /@|https?:|\b(?:linkedin|github)\.com|^(?:technologies|tech stack|stack|tools|skills|languages|demo|live|links?|website|repo(?:sitory)?|source)\b/i;
/** "Jan 2022 – May 2023" beside a job title. */
const DATE_RANGE = /\b(?:19|20)\d{2}\s*(?:[-–—]|to)\s*(?:present|now|current|(?:[a-z]{3,9}\.?\s*)?(?:19|20)\d{2})/i;
const wordCount = (text: string) => (text.match(/\S+/g) ?? []).length;

export type TextRange = { start: number; end: number };

/**
 * Lines about work or projects that say what was done, but not what came of it. A sentence that a PDF wraps over
 * several lines is judged as a whole.
 */
export function linesWithoutResult(resumeText: string): TextRange[] {
  const statements: LocatedLine[][] = [];
  let previous: LocatedLine | undefined;
  for (const line of locateLines(resumeText, {})) {
    const work = line.section === "experience" || line.section === "projects";
    const continues = previous && previous.section === line.section && !line.bulleted && /^\p{Ll}/u.test(line.text);
    if (work && continues) statements.at(-1)!.push(line);
    else if (work) statements.push([line]);
    previous = line;
  }
  return statements
    .filter((lines) => {
      const text = lines.map((line) => line.text).join(" ");
      // A very short first line is a heading such as "Junior software developer", not a wrapped sentence.
      return wordCount(lines[0].text) >= 4 && wordCount(text) >= 5 && !DATE_RANGE.test(text) && !looksLikeTitleLine(text) && !NOT_A_STATEMENT.test(text) &&
        !hasNumber(text) && !NUMBER_WORD.test(text) && !BEFORE_AND_AFTER.test(text);
    })
    .flatMap((lines) => lines.map(({ start, end }) => ({ start, end })));
}
