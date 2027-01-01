import { ACTION_VERBS } from "../../services/analysis/vocabulary";
import {
  looksLikeTitleLine,
  parseResume,
  splitAtColon,
  type ResumeLine,
  type ResumeSection
} from "../../services/resumeFile/sections";
import { blankResumeContent, normalizeResumeContent, type ResumeContent } from "../resumeBuilder/schema";

/**
 * Rule-based reader that turns an uploaded resume's plain text into Builder content.
 * It only copies text that is in the file; it never writes new wording.
 */

export type ImportDraft = {
  content: ResumeContent;
  /** Lines dawn could not place in a section; shown to the user so nothing is silently lost. */
  unplaced: string[];
  warnings: string[];
};

type Contact = ResumeContent["contact"];
type ExperienceEntry = ResumeContent["experience"][number];
type EducationEntry = ResumeContent["education"][number];
type SkillGroup = ResumeContent["skills"][number];
type ProjectEntry = ResumeContent["projects"][number];
type CertificationEntry = ResumeContent["certifications"][number];
type AwardEntry = ResumeContent["awards"][number];
type LanguageEntry = ResumeContent["languages"][number];

// Builder schema limits (api/src/modules/resumeBuilder/schema.ts).
export const LIMITS = {
  short: 180,
  location: 160,
  date: 40,
  bullet: 1200,
  bullets: 30,
  details: 2000,
  summary: 3000,
  skillItem: 120,
  skillItems: 50,
  skillCategory: 100,
  technologies: 30,
  entries: 30,
  experienceEntries: 50,
  links: 10,
  language: 120,
  awardDescription: 1000
} as const;

// ---------------------------------------------------------------------------
// Small text helpers
// ---------------------------------------------------------------------------

/** Trims values to Builder limits and remembers whether anything was shortened. */
export class Clipper {
  clipped = false;
  text(value: string | undefined, max: number) {
    const trimmed = value?.replace(/\s+/g, " ").trim();
    if (!trimmed) return undefined;
    if (trimmed.length <= max) return trimmed;
    this.clipped = true;
    return trimmed.slice(0, max).trim();
  }
  list<T>(values: T[], max: number) {
    if (values.length > max) this.clipped = true;
    return values.slice(0, max);
  }
}

const SEPARATOR_EDGES = /^[\s|,;:–—\-]+|[\s|,;:–—\-]+$/g;

/**
 * Trims separators from the ends of a value. A bracket at an end goes only when its partner is not
 * in the value, so "JavaScript (ES6+)" keeps its ")" but "AICPA ()" (a date taken out) loses both.
 */
function tidy(value: string) {
  let result = value.replace(/\(\s*[|,;:–—-]*\s*\)/g, " ").replace(/\s{2,}/g, " ");
  for (let previous = ""; previous !== result;) {
    previous = result;
    result = result.replace(SEPARATOR_EDGES, "");
    if (result.startsWith("(") && !result.includes(")")) result = result.slice(1);
    if (result.endsWith(")") && !result.includes("(")) result = result.slice(0, -1);
  }
  return result.trim();
}

function wordCount(value: string) {
  return (value.match(/\S+/g) ?? []).length;
}

function firstWord(value: string) {
  return value.toLowerCase().match(/^[a-z]+/)?.[0] ?? "";
}

function startsWithActionVerb(value: string) {
  const word = firstWord(value);
  return ACTION_VERBS.has(word) || (word.length > 4 && word.endsWith("ed"));
}

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

const MONTH = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?";
const DATE = `(?:${MONTH}\\s*'?\\d{2,4}|\\d{1,2}[/.-]\\d{4}|(?:19|20)\\d{2})`;
const CURRENT = "(?:present|current|now|today|ongoing|date)";
const RANGE_PATTERN = new RegExp(`(${DATE})\\s*(?:-|\\u2013|\\u2014|to|until|till)\\s*(${DATE}|${CURRENT})`, "i");
const SINGLE_DATE_PATTERN = new RegExp(`(?:(?:expected|graduated|graduation|issued|completed|completion|awarded|finished):?\\s+)?(${DATE})`, "i");

type DateRange = { startDate?: string; endDate?: string; current?: boolean };

function takeDateRange(text: string): { range: DateRange | null; rest: string } {
  const match = text.match(RANGE_PATTERN);
  if (!match) return { range: null, rest: text };
  const current = new RegExp(`^${CURRENT}$`, "i").test(match[2]);
  return {
    range: { startDate: match[1], endDate: current ? undefined : match[2], current: current || undefined },
    rest: text.replace(match[0], " ")
  };
}

/** A month and year, or a year after a separator, at the end of a job's header: "Trainee   Jan 2026". */
const TRAILING_DATE_PATTERN = new RegExp(`(?:^|\\s|[|,(–—-])(${MONTH}\\s*'?\\d{2,4}|\\d{1,2}[/.-]\\d{4}|(?<=(?:^|[|,(–—-])\\s*)(?:19|20)\\d{2})\\)?$`, "i");

function takeTrailingDate(text: string): { date?: string; rest: string } {
  const match = text.match(TRAILING_DATE_PATTERN);
  if (!match) return { rest: text };
  return { date: match[1], rest: text.slice(0, match.index) };
}

function takeSingleDate(text: string): { date?: string; rest: string } {
  const match = text.match(SINGLE_DATE_PATTERN);
  if (!match) return { rest: text };
  return { date: match[1], rest: text.replace(match[0], " ") };
}

// ---------------------------------------------------------------------------
// Header splitting ("Title — Company | City")
// ---------------------------------------------------------------------------

const COMPANY_WORDS = /\b(ltd|limited|inc|llc|llp|plc|corp|corporation|co\.|company|group|bank|labs?|pte|gmbh|holdings|partners|associates|agency|studio|consulting|services|solutions|technologies|ministry|department|hospital)\b/i;
const SCHOOL_WORDS = /\b(university|college|institute|school|academy|polytechnic|conservatory|centre|center)\b/i;
const DEGREE_WORDS = /\b(bachelor|master|associate|diploma|certificate|doctor|phd|ph\.d|mba|bba|b\.?\s?a\.?|b\.?\s?s\.?c?\.?|b\.?\s?com|b\.?\s?eng|m\.?\s?a\.?|m\.?\s?s\.?c?\.?|m\.?\s?com|m\.?\s?eng|ged|high school|a levels?|o levels?)\b/i;

/** Splits a header line into its parts on the strongest separator present. */
function headerParts(text: string) {
  for (const separator of [/\s*\|\s*/, /\s+[–—]\s+/, /\s+-\s+/, /\s+at\s+/i, /\s*,\s+/]) {
    const parts = text.split(separator).map(tidy).filter(Boolean);
    if (parts.length >= 2) return parts;
  }
  const single = tidy(text);
  return single ? [single] : [];
}

// ---------------------------------------------------------------------------
// Grouping a section into entries
// ---------------------------------------------------------------------------

type Block = { header: string[]; dates: DateRange | null; kinds: Set<string>; body: string[] };

function isHeaderLine(line: ResumeLine) {
  if (line.bulleted) return false;
  if (RANGE_PATTERN.test(line.text)) return true;
  if (startsWithActionVerb(line.text) || /[.!?]$/.test(line.text)) return false;
  return wordCount(line.text) <= 12 && looksLikeTitleLine(line.text);
}

/**
 * Groups lines into entries. A run of up to three header lines (title, employer, dates) starts an
 * entry; the bullets and sentences after it are its body. Lines before the first header are returned
 * as orphans.
 *
 * `kindsOf` names what a header line holds (for example "school" or "degree"). A header line whose
 * kind the current entry already has starts a new entry, so "B.A. …" followed by "M.A. …" are two.
 */
function groupBlocks(
  lines: ResumeLine[],
  isHeader: (line: ResumeLine) => boolean = isHeaderLine,
  kindsOf: (text: string) => string[] = () => []
) {
  const blocks: Block[] = [];
  const orphans: string[] = [];
  let current: Block | null = null;

  for (const line of lines) {
    if (isHeader(line)) {
      const { range, rest } = takeDateRange(line.text);
      // A line holding only dates belongs to the entry above it when that entry has none yet.
      if (range && !tidy(rest) && current && !current.dates) {
        current.dates = range;
        continue;
      }
      const text = tidy(rest);
      const kinds = text ? kindsOf(text) : [];
      const canExtend = current !== null && current.body.length === 0 && current.header.length < 3 &&
        !(range && current.dates) && !kinds.some((kind) => current!.kinds.has(kind));
      if (!canExtend) {
        current = { header: [], dates: null, kinds: new Set(), body: [] };
        blocks.push(current);
      }
      const block = current!;
      if (range) block.dates = range;
      if (text) block.header.push(text);
      kinds.forEach((kind) => block.kinds.add(kind));
      continue;
    }

    if (!current) {
      orphans.push(line.text);
      continue;
    }
    // A line that starts lowercase after an unfinished line is a wrapped continuation (common in PDFs).
    const previous = current.body[current.body.length - 1];
    if (previous && !line.bulleted && /^[a-z]/.test(line.text) && !/[.!?]$/.test(previous)) {
      current.body[current.body.length - 1] = `${previous} ${line.text}`;
    } else {
      current.body.push(line.text);
    }
  }
  return { blocks, orphans };
}

// ---------------------------------------------------------------------------
// Section readers
// ---------------------------------------------------------------------------

const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
// Starts at a bracket only when it closes around an area or country code, as in "(512) 555-0174".
const PHONE_PATTERN = /(?:\((?=\+?\d{1,5}\)))?\+?\d[\d\s().-]{7,}\d/g;
const URL_PATTERN = /(?:https?:\/\/)?(?:www\.)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s|,]*)?/gi;

function findPhone(text: string) {
  return (text.match(PHONE_PATTERN) ?? []).find((candidate) => {
    const digits = candidate.replace(/\D/g, "").length;
    return digits >= 9 && digits <= 15 && !RANGE_PATTERN.test(candidate);
  });
}

/** True for a URL-shaped match that is clearly a link, so "Node.js" in a headline stays text. */
function looksLikeLink(match: string) {
  if (match.includes("@")) return false;
  return /^(https?:\/\/|www\.)/i.test(match) || match.includes("/") || /\.(com|org|net|io|dev|me|co|app|page|site|info)$/i.test(match);
}

function linksIn(text: string) {
  return (text.match(URL_PATTERN) ?? []).filter(looksLikeLink);
}

function toUrl(match: string) {
  try {
    return new URL(/^https?:\/\//i.test(match) ? match : `https://${match}`).toString().replace(/\/$/, "");
  } catch {
    return undefined;
  }
}

/** "Demo: https://… | Code: github.com/…" — a line of links with short labels. */
function isLinkLine(text: string) {
  const links = linksIn(text);
  if (!links.length) return false;
  const labels = links.reduce((rest, link) => rest.replace(link, " "), text).replace(/[|:]/g, " ");
  return wordCount(labels) <= 6;
}

function linkLabel(url: URL) {
  const host = url.hostname.replace(/^www\./, "");
  if (host.endsWith("linkedin.com")) return "LinkedIn";
  if (host.endsWith("github.com")) return "GitHub";
  return "Website";
}

/** A short line holding an email, a phone number, or a LinkedIn address. */
function isContactDetailLine(text: string) {
  if (wordCount(text) > 10) return false;
  return EMAIL_PATTERN.test(text) || Boolean(findPhone(text)) || /linkedin\.com\/in\//i.test(text);
}

function readContact(lines: ResumeLine[], clip: Clipper) {
  const contact: Contact = { name: "" };
  const links: NonNullable<Contact["links"]> = [];
  const leftovers: string[] = [];

  const pieces = lines.flatMap((line) => line.text.split(/\s*\|\s*|\s{3,}/)).map((piece) => piece.trim()).filter(Boolean);
  for (const piece of pieces) {
    let rest = piece;

    const email = rest.match(EMAIL_PATTERN)?.[0];
    if (email && !contact.email) {
      contact.email = clip.text(email, 320);
      rest = rest.replace(email, " ");
    }
    const phone = findPhone(rest);
    if (phone && !contact.phone) {
      contact.phone = clip.text(phone, 60);
      rest = rest.replace(phone, " ");
    }
    for (const match of linksIn(rest)) {
      try {
        const url = new URL(/^https?:\/\//i.test(match) ? match : `https://${match}`);
        if (links.length < LIMITS.links) links.push({ label: linkLabel(url), url: url.toString().replace(/\/$/, "") });
        rest = rest.replace(match, " ");
      } catch {
        // Not a usable URL; leave it in the text.
      }
    }

    rest = tidy(rest.replace(/^(email|e-mail|phone|mobile|tel|linkedin|github|website)\s*:?/i, ""));
    if (!rest) continue;

    if (!contact.name && !/\d/.test(rest) && wordCount(rest) <= 5 && /^[\p{L}][\p{L}'.\- ]+$/u.test(rest)) {
      contact.name = clip.text(rest, 160) ?? "";
    } else if (!contact.location && (/\b(remote|hybrid)\b/i.test(rest) || (/,/.test(rest) && wordCount(rest) <= 6 && !/\d{3,}/.test(rest)))) {
      contact.location = clip.text(rest, LIMITS.location);
    } else if (contact.name && !contact.headline && wordCount(rest) <= 12 && !/\d{3,}/.test(rest) && !/[.!?]$/.test(rest)) {
      contact.headline = clip.text(rest, LIMITS.short);
    } else {
      leftovers.push(rest);
    }
  }
  if (links.length) contact.links = links;
  return { contact, leftovers };
}

function readSummary(lines: ResumeLine[], clip: Clipper) {
  return clip.text(lines.map((line) => line.text).join(" "), LIMITS.summary);
}

function assignTitleAndEmployer(parts: string[]) {
  const [first, second, third] = parts;
  // "Acme Ltd — Accountant" puts the company first; most resumes put the title first.
  if (second && COMPANY_WORDS.test(first) && !COMPANY_WORDS.test(second)) {
    return { title: second, employer: first, location: third };
  }
  return { title: first, employer: second, location: third };
}

/** Labels such as "Duties and Responsibilities:" introduce a job's bullets; they are not a new job. */
const BULLET_LABEL = /^(?:(?:key|main|major) )?(?:duties|responsibilities|achievements|accomplishments)(?: (?:and|&) (?:duties|responsibilities|achievements|accomplishments))?\s*:?$/i;

function readExperience(lines: ResumeLine[], clip: Clipper) {
  const { blocks, orphans } = groupBlocks(lines.filter((line) => !BULLET_LABEL.test(line.text)));
  const entries: ExperienceEntry[] = blocks.map((block, index) => {
    let dates = block.dates;
    const parts = block.header.flatMap((header) => {
      const single = dates ? { rest: header } : takeTrailingDate(header);
      // One date is kept as the end date, as for education, so it prints the way the file shows it.
      if (single.date) dates = { endDate: single.date };
      return headerParts(single.rest);
    });
    const { title, employer, location } = assignTitleAndEmployer(parts);
    return {
      id: `exp-${index + 1}`,
      title: clip.text(title, LIMITS.short),
      employer: clip.text(employer, LIMITS.short),
      location: clip.text(location, LIMITS.location),
      startDate: clip.text(dates?.startDate, LIMITS.date),
      endDate: clip.text(dates?.endDate, LIMITS.date),
      current: dates?.current,
      bullets: clip.list(block.body.map((bullet) => clip.text(bullet, LIMITS.bullet)!).filter(Boolean), LIMITS.bullets)
    };
  });
  return { entries: clip.list(entries, LIMITS.experienceEntries), orphans };
}

function isEducationHeader(line: ResumeLine) {
  if (line.bulleted) return false;
  if (RANGE_PATTERN.test(line.text) || SCHOOL_WORDS.test(line.text) || DEGREE_WORDS.test(line.text)) return true;
  // Qualifications such as "ACCA Qualification — Association of ..." have no degree or school word.
  // Lines with a colon ("GPA: 3.8") or sentences are details, not new entries.
  return !line.text.includes(":") && !/[.!?]$/.test(line.text) && !startsWithActionVerb(line.text) &&
    wordCount(line.text) <= 12 && looksLikeTitleLine(line.text);
}

function splitDegree(text: string) {
  // "Bachelor of Science in Accounting" -> degree "Bachelor of Science", field "Accounting".
  // "Master of Business Administration" has no "in", so it stays whole.
  const inField = text.match(/^(.+?)\s+in\s+(.+)$/i);
  if (inField && DEGREE_WORDS.test(inField[1])) return { degree: inField[1], fieldOfStudy: inField[2] };
  const abbreviation = text.match(/^((?:[A-Z]\.?){2,4}(?:\s?(?:Sc|Com|Eng)\.?)?|MBA|BBA|Ph\.?D\.?)\s+(.+)$/);
  if (abbreviation && DEGREE_WORDS.test(abbreviation[1])) return { degree: abbreviation[1], fieldOfStudy: abbreviation[2] };
  return { degree: text, fieldOfStudy: undefined };
}

function readEducation(lines: ResumeLine[], clip: Clipper) {
  const educationKinds = (text: string) => {
    const school = SCHOOL_WORDS.test(text);
    // Any header part that is not a school name is treated as the qualification.
    const degree = DEGREE_WORDS.test(text) || headerParts(takeSingleDate(text).rest).some((part) => !SCHOOL_WORDS.test(part));
    return [...(school ? ["school"] : []), ...(degree ? ["degree"] : [])];
  };
  const { blocks, orphans } = groupBlocks(lines, isEducationHeader, educationKinds);
  const entries: EducationEntry[] = blocks.map((block, index) => {
    let dates = block.dates;
    const parts: string[] = [];
    for (const header of block.header) {
      const single = dates ? { rest: header } : takeSingleDate(header);
      if (!dates && single.date) dates = { endDate: single.date };
      parts.push(...headerParts(single.rest));
    }
    const schoolPart = parts.find((part) => SCHOOL_WORDS.test(part));
    const degreePart = parts.find((part) => part !== schoolPart && DEGREE_WORDS.test(part)) ??
      parts.find((part) => part !== schoolPart);
    // Without a school word, the part that is not the degree is still most likely the institution.
    const institution = schoolPart ?? parts.find((part) => part !== degreePart);
    const location = parts.find((part) => part !== institution && part !== degreePart);
    const degree = degreePart ? splitDegree(degreePart) : { degree: undefined, fieldOfStudy: undefined };
    return {
      id: `edu-${index + 1}`,
      degree: clip.text(degree.degree, LIMITS.short),
      fieldOfStudy: clip.text(degree.fieldOfStudy, LIMITS.short),
      institution: clip.text(institution, LIMITS.short),
      location: clip.text(location, LIMITS.location),
      startDate: clip.text(dates?.startDate, LIMITS.date),
      endDate: clip.text(dates?.endDate, LIMITS.date),
      inProgress: dates?.current,
      details: clip.text(block.body.join("\n"), LIMITS.details)
    };
  });
  return { entries: clip.list(entries, LIMITS.entries), orphans };
}

/** Splits a list on commas, semicolons, bars, and bullets, but not inside brackets. */
function splitItems(text: string) {
  const items: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of text) {
    if (char === "(" || char === "[") depth += 1;
    if ((char === ")" || char === "]") && depth > 0) depth -= 1;
    if (depth === 0 && /[,;|•·]/.test(char)) {
      items.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  items.push(current);
  return items.map(tidy).filter(Boolean);
}

function readSkills(lines: ResumeLine[], clip: Clipper) {
  const groups: SkillGroup[] = [];
  const unplaced: string[] = [];
  const general: string[] = [];

  for (const line of lines) {
    const colonParts = splitAtColon(line.text);
    if (colonParts && colonParts.rest && wordCount(colonParts.head) <= 4) {
      groups.push({ id: `skills-${groups.length + 1}`, category: clip.text(colonParts.head, LIMITS.skillCategory) ?? "Skills", items: splitItems(colonParts.rest) });
      continue;
    }
    for (const item of splitItems(line.text)) {
      if (item.length > LIMITS.skillItem || wordCount(item) > 8) unplaced.push(item);
      else general.push(item);
    }
  }
  if (general.length) groups.push({ id: `skills-${groups.length + 1}`, category: groups.length ? "Other skills" : "Skills", items: general });

  const seen = new Set<string>();
  const deduped = groups.map((group) => ({
    ...group,
    items: clip.list(group.items.filter((item) => {
      const key = item.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).map((item) => clip.text(item, LIMITS.skillItem)!), LIMITS.skillItems)
  })).filter((group) => group.items.length > 0);

  return { groups: clip.list(deduped, LIMITS.entries), unplaced };
}

/** "Technologies: React, Node.js" and similar lines list a project's tools. */
const TECH_LINE = /^(?:tech(?:nologies|nology| stack)?|stack|built with|tools(?: used)?)\s*:\s*/i;
const PROJECT_TITLE_SEPARATOR = /\s+\|\s+|\s+[–—]\s+/;

function isProjectHeader(line: ResumeLine) {
  if (line.bulleted || isLinkLine(line.text) || TECH_LINE.test(line.text)) return false;
  if (isHeaderLine(line)) return true;
  // "Name | React, Node.js, …" is a title however many technologies follow it. A first word with a
  // colon is a name ("Posted: Blog app"), not a verb starting a bullet ("Posted weekly updates").
  const [name, ...rest] = line.text.split(PROJECT_TITLE_SEPARATOR);
  const startsLikeBullet = startsWithActionVerb(name) && !/^\S+:/.test(name);
  return rest.length > 0 && wordCount(name) <= 8 && !startsLikeBullet && !/[.!?]$/.test(name) && looksLikeTitleLine(name);
}

/** "React, TypeScript, Vite": two or more short items. */
function isTechList(part: string) {
  const items = splitItems(part);
  return items.length >= 2 && items.every((item) => wordCount(item) <= 4);
}

function readProjects(lines: ResumeLine[], clip: Clipper) {
  const { blocks, orphans } = groupBlocks(lines, isProjectHeader);
  const entries: ProjectEntry[] = blocks.map((block, index) => {
    const [name, ...others] = block.header.flatMap(headerParts);
    const technologies: string[] = [];
    const roles: string[] = [];
    for (const part of others) {
      if (isTechList(part)) technologies.push(...splitItems(part));
      else roles.push(part);
    }

    const bullets: string[] = [];
    let url: string | undefined;
    for (const line of block.body) {
      const techLabel = line.match(TECH_LINE)?.[0];
      if (techLabel) {
        technologies.push(...splitItems(line.slice(techLabel.length)));
        continue;
      }
      // The first link becomes the project's link; the line stays a bullet so other links are kept.
      url ??= linksIn(line).map(toUrl).find(Boolean);
      bullets.push(line);
    }

    const uniqueTechnologies = [...new Map(technologies.map((item) => [item.toLowerCase(), item])).values()];
    return {
      id: `project-${index + 1}`,
      name: clip.text(name, LIMITS.short) ?? "",
      role: clip.text(roles.join(" | "), LIMITS.short),
      url: url && url.length <= 500 ? url : undefined,
      startDate: clip.text(block.dates?.startDate, LIMITS.date),
      endDate: clip.text(block.dates?.endDate, LIMITS.date),
      technologies: clip.list(uniqueTechnologies.map((item) => clip.text(item, LIMITS.skillItem)!).filter(Boolean), LIMITS.technologies),
      bullets: clip.list(bullets.map((bullet) => clip.text(bullet, LIMITS.bullet)!).filter(Boolean), LIMITS.bullets)
    };
  });
  return { entries: clip.list(entries, LIMITS.entries), orphans };
}

function readCertifications(lines: ResumeLine[], clip: Clipper) {
  const entries: CertificationEntry[] = lines.map((line, index) => {
    const { date, rest } = takeSingleDate(line.text);
    const [name, issuer] = headerParts(rest);
    return {
      id: `cert-${index + 1}`,
      name: clip.text(name, LIMITS.short) ?? "",
      issuer: clip.text(issuer, LIMITS.short) ?? "",
      issueDate: clip.text(date, LIMITS.date)
    };
  }).filter((entry) => entry.name);
  return clip.list(entries, LIMITS.entries);
}

function readAwards(lines: ResumeLine[], clip: Clipper) {
  const entries: AwardEntry[] = lines.map((line, index) => {
    const { date, rest } = takeSingleDate(line.text);
    const [title, issuer, ...more] = headerParts(rest);
    return {
      id: `award-${index + 1}`,
      title: clip.text(title, LIMITS.short) ?? "",
      issuer: clip.text(issuer, LIMITS.short),
      date: clip.text(date, LIMITS.date),
      description: clip.text(more.join(", "), LIMITS.awardDescription)
    };
  }).filter((entry) => entry.title);
  return clip.list(entries, LIMITS.entries);
}

export const PROFICIENCY: Array<[LanguageEntry["proficiency"], RegExp]> = [
  ["native", /native|mother tongue|first language/i],
  ["fluent", /fluent|bilingual|advanced|proficient/i],
  ["professional", /professional|business|working/i],
  ["conversational", /conversational|intermediate/i],
  ["basic", /basic|beginner|elementary|limited/i]
];

function readLanguages(lines: ResumeLine[], clip: Clipper) {
  let guessedLevel = false;
  const entries: LanguageEntry[] = [];
  for (const item of lines.flatMap((line) => line.text.split(/\s*[,;]\s*/))) {
    const match = item.match(/^([\p{L} ]+?)\s*(?:[(:\-–—]\s*([^)]*)\)?)?$/u);
    if (!match) continue;
    const level = PROFICIENCY.find(([, pattern]) => pattern.test(match[2] ?? ""))?.[0];
    if (!level) guessedLevel = true;
    const language = clip.text(match[1], LIMITS.language);
    if (language) entries.push({ id: `language-${entries.length + 1}`, language, proficiency: level ?? "basic" });
  }
  return { entries: clip.list(entries, LIMITS.entries), guessedLevel };
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

export function parseResumeForBuilder(text: string): ImportDraft {
  const clip = new Clipper();
  const warnings: string[] = [];
  const unplaced: string[] = [];
  const parsed = parseResume(text, { splitDashes: false });
  const { headings } = parsed;
  // Two-column templates often put the email and phone under a sidebar heading. Such a line is read
  // as a contact detail only when the top of the resume lacks that detail, so a referee's email
  // further down never replaces the person's own.
  const top = parsed.lines.filter((line) => line.section === null).map((line) => line.text).join("\n");
  const missing = { email: !EMAIL_PATTERN.test(top), phone: !findPhone(top), linkedIn: !/linkedin\.com\//i.test(top) };
  const lines = parsed.lines.map((line) => {
    if (!line.section || !isContactDetailLine(line.text)) return line;
    const fills = (missing.email && EMAIL_PATTERN.test(line.text)) || (missing.phone && Boolean(findPhone(line.text))) ||
      (missing.linkedIn && /linkedin\.com\//i.test(line.text));
    return fills ? { ...line, section: null } : line;
  });
  const linesIn = (section: ResumeSection | null) => lines.filter((line) => line.section === section);

  const contactLines = linesIn(null);
  if (!headings.size) {
    warnings.push("dawn did not find section headings such as Experience or Education, so most of the text is listed under Not placed.");
  }
  // Without headings only the first few lines are likely to be contact details.
  const { contact, leftovers } = readContact(headings.size ? contactLines : contactLines.slice(0, 4), clip);
  unplaced.push(...leftovers);
  if (!headings.size) unplaced.push(...contactLines.slice(4).map((line) => line.text));

  const experience = readExperience(linesIn("experience"), clip);
  const education = readEducation(linesIn("education"), clip);
  const skills = readSkills(linesIn("skills"), clip);
  const projects = readProjects(linesIn("projects"), clip);
  const languages = readLanguages(linesIn("languages"), clip);
  unplaced.push(...experience.orphans, ...education.orphans, ...skills.unplaced, ...projects.orphans);

  if (!contact.name) warnings.push("dawn could not find your name. Add it in the Heading step.");
  if (headings.has("experience") && experience.entries.length === 0) warnings.push("dawn found an Experience section but could not split it into jobs.");
  if (experience.entries.some((entry) => !entry.startDate && !entry.endDate && !entry.current)) warnings.push("Some jobs have no dates. Check them in the Experience step.");
  if (languages.guessedLevel) warnings.push("Some languages had no level, so they are set to Basic. Update them in the Builder.");

  const content = normalizeResumeContent({
    ...blankResumeContent,
    contact,
    summary: readSummary(linesIn("summary"), clip) ?? "",
    experience: experience.entries,
    education: education.entries,
    skills: skills.groups,
    projects: projects.entries,
    certifications: readCertifications(linesIn("certifications"), clip),
    awards: readAwards(linesIn("awards"), clip),
    languages: languages.entries
  });
  if (clip.clipped) warnings.push("Some text was longer than the Builder allows and was shortened.");

  return { content, unplaced: unplaced.map((line) => line.trim()).filter(Boolean), warnings };
}
