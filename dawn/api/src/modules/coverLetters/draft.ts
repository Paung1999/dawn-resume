import { ACTION_VERBS } from "../../services/analysis/vocabulary";
import type { ResumeContent } from "../resumeBuilder/schema";

/**
 * Cover letter drafting. The template uses only facts from the resume. AI drafts are checked sentence
 * by sentence so nothing reaches the user that the resume doesn't support.
 */

export const GREETING = "Dear Hiring Manager,";
export const SIGN_OFF = "Sincerely,";
export const MAX_LETTER_LENGTH = 8000;

type TemplateInput = {
  content: ResumeContent;
  resumeText: string;
  jobTitle: string;
  company?: string | null;
  matchedKeywords: string[];
};

function sentence(text: string) {
  const trimmed = text.trim().replace(/\s+/g, " ");
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

/** "Reconciled 40 accounts" -> "reconciled 40 accounts"; null when the bullet doesn't start with a verb. */
function asClause(bullet: string) {
  const trimmed = bullet.trim();
  const firstWord = trimmed.match(/^[A-Za-z]+/)?.[0] ?? "";
  const lower = firstWord.toLowerCase();
  const isVerb = ACTION_VERBS.has(lower) || (lower.length > 4 && lower.endsWith("ed"));
  // Keep acronyms and names as written ("IFRS ..."); only lowercase an ordinary capitalized verb.
  if (!isVerb || firstWord.slice(1) !== firstWord.slice(1).toLowerCase()) return null;
  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1).replace(/[.!?]+$/, "");
}

/** Writes a keyword the way the resume does ("ifrs" -> "IFRS"), falling back to the keyword itself. */
function asWritten(keyword: string, resumeText: string) {
  const index = resumeText.toLowerCase().indexOf(keyword.toLowerCase());
  return index >= 0 ? resumeText.slice(index, index + keyword.length) : keyword;
}

function listOf(items: string[]) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** The body paragraphs of a template letter built only from the resume's own details. */
export function templateParagraphs({ content, resumeText, jobTitle, company, matchedKeywords }: TemplateInput) {
  const paragraphs: string[] = [];
  paragraphs.push(sentence(`I'm writing to apply for the ${jobTitle} role${company ? ` at ${company}` : ""}`));

  const role = content.experience.find((entry) => entry.title || entry.employer);
  if (role) {
    const where = [role.title ? `as ${role.title}` : "", role.employer ? `at ${role.employer}` : ""].filter(Boolean).join(" ");
    const clauses = (role.bullets ?? []).map(asClause).filter((clause): clause is string => Boolean(clause)).slice(0, 2);
    const middle: string[] = [];
    if (clauses[0]) middle.push(sentence(`In my role ${where}, I ${clauses[0]}`));
    else middle.push(sentence(`${role.current ? "I currently work" : "Most recently, I worked"} ${where}`));
    if (clauses[1]) middle.push(sentence(`I also ${clauses[1]}`));
    paragraphs.push(middle.join(" "));
  }

  // Only keywords the resume already has: the letter repeats strengths, it never claims new ones.
  const strengths = [...new Set(matchedKeywords.map((keyword) => asWritten(keyword, resumeText)))].slice(0, 5);
  if (strengths.length) paragraphs.push(sentence(`My experience includes ${listOf(strengths)}`));

  paragraphs.push(sentence(`Thank you for considering my application. I would welcome the chance to discuss how my experience could support ${company || "your team"}`));
  return paragraphs;
}

/** The full letter: greeting, body paragraphs, and sign-off with the person's name. */
export function composeLetter(paragraphs: string[], name?: string | null) {
  return [GREETING, ...paragraphs, `${SIGN_OFF}\n${name?.trim() ?? ""}`.trim()].join("\n\n").slice(0, MAX_LETTER_LENGTH);
}

// Capitalized words a letter may use without the resume containing them.
const LETTER_WORDS = new Set([
  "i", "i'm", "i've", "i'd", "i'll", "dear", "hiring", "manager", "team", "sincerely", "regards", "kind", "best", "thank", "thanks",
  "january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december",
  "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"
]);

function numbersIn(value: string) {
  return value.match(/\d+(?:[.,]\d+)*/g) ?? [];
}

/** A sentence is kept only when its numbers and capitalized names all come from the resume or the job's own title and company. */
function sentenceIsGrounded(text: string, sourceLower: string, sourceNumbers: Set<string>, allowedLower: string) {
  if (numbersIn(text).some((number) => !sourceNumbers.has(number))) return false;
  if ((text.match(/[%$€£]/g) ?? []).some((symbol) => !sourceLower.includes(symbol))) return false;
  const words = text.split(/\s+/).slice(1).map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}+#]+$/gu, "").replace(/'s$/i, ""));
  return words.every((word) => {
    if (!/^\p{Lu}/u.test(word)) return true;
    const lower = word.toLowerCase();
    return LETTER_WORDS.has(lower) || sourceLower.includes(lower) || allowedLower.includes(lower);
  });
}

/**
 * Checks an AI draft sentence by sentence against the resume. Returns the paragraphs that still have
 * content and how many sentences were removed. Greetings and sign-offs from the AI are dropped, since
 * dawn adds its own.
 */
export function groundLetterParagraphs(paragraphs: string[], resumeText: string, allowed: Array<string | null | undefined>) {
  const sourceLower = resumeText.toLowerCase();
  const sourceNumbers = new Set(numbersIn(resumeText));
  const allowedLower = allowed.filter(Boolean).join(" ").toLowerCase();
  let removed = 0;

  const kept = paragraphs
    .map((paragraph) => paragraph.replace(/\s+/g, " ").trim())
    .filter((paragraph) => paragraph && !/^(dear\b|sincerely|kind regards|best regards|regards)\b/i.test(paragraph))
    .map((paragraph) => {
      const sentences = paragraph.split(/(?<=[.!?])\s+/).filter(Boolean);
      const good = sentences.filter((text) => sentenceIsGrounded(text, sourceLower, sourceNumbers, allowedLower));
      removed += sentences.length - good.length;
      return good.join(" ");
    })
    .filter(Boolean);

  return { paragraphs: kept, removed };
}
