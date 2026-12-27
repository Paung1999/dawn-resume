import { listWords } from "@/lib/match-proof";
import type { ResumeCheck, ResumeCheckFinding, ResumeCheckItem, ResumeCheckSection } from "@/lib/types";

export const REPORT_SECTIONS = [
  { key: "documentSynopsisJson", title: "ATS compatibility", question: "Can software read the file?" },
  { key: "dataIdentificationJson", title: "Completeness", question: "Is anything important missing?" },
  { key: "lexicalAnalysisJson", title: "Writing", question: "Is it clear and direct?" },
  { key: "semanticAnalysisJson", title: "Career impact", question: "Does it show what you achieved?" }
] as const;

export type Fix = { id: string; title: string; detail: string; /** The lines it is about are marked on the resume. */ marked?: boolean };

const NUMBERS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const inWords = (count: number) => NUMBERS[count] ?? String(count);
const count = (value: number, noun: string) => `${value} ${noun}${value === 1 ? "" : "s"}`;

function metric(section: ResumeCheckSection | null | undefined, key: string) {
  const value = section?.metrics?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

const needsWork = (item: ResumeCheckItem) => item.status === "WARNING" || item.status === "FAIL";

/** What to do about a check that did not pass, most important first. Checks without an entry here are only listed further down the page. */
const FIXES: Record<string, (item: ResumeCheckItem, report: ResumeCheck) => Omit<Fix, "id">> = {
  "extractable-text": () => ({ title: "Make the text readable", detail: "dawn could read very little text. If the file is a scan or an image, export it again as a PDF with real text." }),
  email: () => ({ title: "Add your email address", detail: "dawn could not find one. Put it near your name, as plain text." }),
  phone: () => ({ title: "Add your phone number", detail: "dawn could not find one. Put it near your name, as plain text." }),
  name: () => ({ title: "Put your name first", detail: "dawn expected your name on the first line." }),
  experience: () => ({ title: "Add your work history", detail: "dawn could not find it. If you have worked before, add it under a plain heading such as Experience." }),
  "measurable-achievements": (_item, report) => report.linesWithoutResult?.length
    ? { title: "Show what changed", detail: "These lines say what you did, not what came of it. Add a number, a time or a result you can stand behind.", marked: true }
    : { title: "Show what changed", detail: "Few of your lines show a result. Add a number, a time or an outcome you can stand behind." },
  education: () => ({ title: "Add your education", detail: "dawn could not find it. Use a plain heading such as Education." }),
  skills: () => ({ title: "Add a skills section", detail: "dawn could not find one. List the skills you would be happy to be asked about." }),
  summary: () => ({ title: "Add a short summary", detail: "Two or three lines at the top tell the reader your role, your level and what you do best." }),
  "word-count": (_item, report) => {
    const words = metric(report.documentSynopsisJson, "wordCount");
    const length = words === null ? "The length is outside the usual range." : `The resume has ${words.toLocaleString("en")} words.`;
    return words !== null && words > 900
      ? { title: "Cut it down", detail: `${length} Between 250 and 900 is easier to read.` }
      : { title: "Say a little more", detail: `${length} Between 250 and 900 gives an employer enough to go on.` };
  },
  "page-count": (_item, report) => ({ title: "Make it shorter", detail: `The resume has ${metric(report.documentSynopsisJson, "pageCount") ?? "more than two"} pages. One or two is usual.` }),
  "parser-warnings": (item) => ({ title: "Check how the file reads", detail: item.message }),
  "action-language": (item) => item.evidence.length
    ? { title: "Vary your opening verbs", detail: `dawn found ${inWords(item.evidence.length)}: ${listWords(item.evidence, "and")}.` }
    : { title: "Start lines with a verb", detail: "Say what you did first, with a word such as built, reduced or led." },
  "personal-pronouns": () => ({ title: "Drop “I” and “my”", detail: "Resumes read better without them. “I built the app” becomes “Built the app”." }),
  "vocabulary-level": () => ({ title: "Use more varied words", detail: "The same words come up often. Say the repeated ones another way, or cut them." }),
  "reading-level": () => ({ title: "Shorten your sentences", detail: "They are long enough to slow a reader down. Split them, or use simpler words." }),
  "hard-skills": () => ({ title: "Name your tools and skills", detail: "dawn recognized few. Write the names of the ones you use, as a job post would." }),
  "soft-skills": () => ({ title: "Show how you work with others", detail: "Mention planning, mentoring or working across teams, if a line of your work shows it." }),
  linkedin: () => ({ title: "Add your LinkedIn address", detail: "dawn could not find one in the file." })
};
const FIX_ORDER = Object.keys(FIXES);

/** Findings from dawn's rules or the AI review that say the same thing as one of the checks. */
const SAME_TOPIC: Array<[RegExp, string]> = [
  [/measur|quantif|achievement|metrics/, "measurable-achievements"],
  [/linkedin/, "linkedin"],
  [/e-?mail/, "email"],
  [/phone/, "phone"],
  [/summary/, "summary"],
  [/(experience|work history).*section|missing.*(experience|work history)/, "experience"],
  [/missing.*education|education section/, "education"],
  [/hard skill/, "hard-skills"],
  [/soft skill/, "soft-skills"]
];
const topicOf = (finding: ResumeCheckFinding) => {
  const words = `${finding.id.replace(/-/g, " ")} ${finding.title}`.toLowerCase();
  return SAME_TOPIC.find(([pattern]) => pattern.test(words))?.[1];
};

/** Every improvement the check suggests, once each, most important first. */
export function fixesFor(report: ResumeCheck): Fix[] {
  const checks = REPORT_SECTIONS.flatMap(({ key }) => report[key]?.checks ?? []);
  const open = checks.filter((item) => needsWork(item) && item.id in FIXES);
  const covered = new Set(open.map((item) => item.id));
  const fromChecks = open.map((item) => ({ rank: FIX_ORDER.indexOf(item.id), fix: { id: item.id, ...FIXES[item.id](item, report) } }));

  const seen = new Set<string>();
  const others = (report.recommendationsJson ?? []).filter((finding) => {
    const topic = topicOf(finding) ?? finding.title.toLowerCase();
    if (covered.has(topic) || seen.has(topic)) return false;
    seen.add(topic);
    return true;
  }).map((finding, index) => ({
    // Ids from the AI review repeat across findings, so they can't be used alone.
    rank: { high: FIX_ORDER.indexOf("measurable-achievements"), medium: FIX_ORDER.indexOf("word-count"), low: FIX_ORDER.length }[finding.severity] + (index + 1) / 100,
    fix: { id: `finding-${index}`, title: finding.title, detail: `${finding.explanation} ${finding.suggestedAction}`.trim() }
  }));
  return [...fromChecks, ...others].sort((left, right) => left.rank - right.rank).map(({ fix }) => fix);
}

export function reportHeadline(score: number, fixes: number) {
  const opening = score >= 90 ? "A strong resume" : score >= 80 ? "A good base" : score >= 60 ? "A fair start" : "Not ready yet";
  return fixes ? `${opening}, with ${inWords(fixes)} ${fixes === 1 ? "thing" : "things"} to fix` : `${opening}, with nothing to fix`;
}

export type CheckLine = { id: string; label: string; detail?: string; status: ResumeCheckItem["status"] };

const LABELS: Record<string, string | ((item: ResumeCheckItem, section: ResumeCheckSection) => string)> = {
  "extractable-text": (item) => item.status === "PASS" ? "The text can be read" : "Little text could be read",
  "file-type": (item) => item.status === "PASS" ? "The file type is supported" : "The file type is not known",
  "page-count": (_item, section) => { const pages = metric(section, "pageCount"); return pages === null ? "Number of pages" : `Length: ${count(pages, "page")}`; },
  "word-count": (_item, section) => { const words = metric(section, "wordCount"); return words === null ? "Length" : `Length: ${words.toLocaleString("en")} words`; },
  "parser-warnings": (item) => item.status === "PASS" ? "No problems reading the file" : "Problems reading the file",
  "resume-sections": (_item, section) => { const found = metric(section, "sectionCount"); return found === null ? "Common sections" : `${found} of 6 common sections found`; },
  name: "Full name",
  email: "Email address",
  phone: "Phone number",
  linkedin: "LinkedIn address",
  summary: "Summary",
  experience: "Work history",
  education: "Education",
  skills: "Skills",
  "personal-pronouns": (_item, section) => { const found = metric(section, "personalPronounCount"); return found === 0 ? "No first-person words" : found === null ? "First-person words" : count(found, "first-person word"); },
  "quantified-data": (_item, section) => { const found = metric(section, "quantifiedDataCount"); return found === null ? "Numbers used" : `${count(found, "number")} used`; },
  "vocabulary-level": "Variety of words",
  "reading-level": (_item, section) => { const level = metric(section, "readingLevel"); return level === null ? "Reading level" : `Reading level ${level}`; },
  "action-language": "Variety of action verbs",
  "measurable-achievements": (_item, section) => { const found = metric(section, "achievementCount"); return found === null ? "Lines with a measurable result" : `${count(found, "line")} with a measurable result`; },
  "hard-skills": "Hard skills",
  "soft-skills": "Soft skills",
  "role-clarity": (item) => item.status === "PASS" ? "Your role is clear" : "Your role is not clear yet"
};
/** Checks whose evidence is a short list of words worth showing. */
const LISTS_EVIDENCE = new Set(["hard-skills", "soft-skills", "action-language", "resume-sections"]);

export function checkLines(section: ResumeCheckSection): CheckLine[] {
  return section.checks.map((item) => {
    const label = LABELS[item.id];
    const detail = LISTS_EVIDENCE.has(item.id) ? item.evidence.join(", ") : item.id === "parser-warnings" && needsWork(item) ? item.message : "";
    return { id: item.id, status: item.status, label: typeof label === "function" ? label(item, section) : label ?? item.label, ...(detail && { detail }) };
  });
}
