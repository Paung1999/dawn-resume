import { scoreBarColors } from "@/theme/colors";
import type { Analysis, CheckStatus, ResumeCheck, ResumeCheckFinding, ResumeCheckSection } from "./types";

/** Reading ATS check and Resume Checker results, with the same rules as the web report pages. */

export function scoreLabel(score?: number | null): string {
  if (score === undefined || score === null) return "—";
  if (score >= 80) return "Strong match";
  if (score >= 60) return "Promising";
  return "Needs work";
}

export function scoreBarColor(score: number): string {
  if (score >= 80) return scoreBarColors.teal;
  if (score >= 70) return scoreBarColors.cyan;
  if (score >= 60) return scoreBarColors.amber;
  if (score >= 50) return scoreBarColors.purple;
  return scoreBarColors.red;
}

export function isRunning(status: CheckStatus): boolean {
  return status === "QUEUED" || status === "PROCESSING";
}

/** How often a report screen asks for news while its check runs. */
export const POLL_INTERVAL_MS = 1500;

export const BREAKDOWN_LABELS: Array<[keyof NonNullable<Analysis["scoreBreakdownJson"]>, string]> = [
  ["keywordAlignment", "Keyword alignment"],
  ["skillsEvidence", "Skills evidence"],
  ["achievementsClarity", "Achievements and clarity"],
  ["structureReadability", "Structure and readability"],
  ["jobCoverage", "Job coverage"]
];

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

/** How the check was scored. Older analyses saved no source; they were scored with AI. */
export function scoringSourceOf(metadata: Analysis["aiMetadataJson"]): "provider" | "deterministic" | "deterministic-fallback" {
  const value = metadata?.aiSource;
  return value === "deterministic" || value === "deterministic-fallback" ? value : "provider";
}

/**
 * Missing keywords with the ones the job lists as required first. A term the AI reported as matched is never shown
 * as missing.
 */
export function orderMissingKeywords(data: Pick<Analysis, "matchedKeywordsJson" | "missingKeywordsJson" | "aiMetadataJson">) {
  const matched = new Set((data.matchedKeywordsJson ?? []).map((keyword) => keyword.toLowerCase()));
  const required = keywordImportanceOf(data.aiMetadataJson)
    .filter((keyword) => keyword.importance === "required" && !keyword.matched && !matched.has(keyword.term.toLowerCase()))
    .map((keyword) => keyword.term);
  const requiredSet = new Set(required.map((keyword) => keyword.toLowerCase()));
  const other = (data.missingKeywordsJson ?? []).filter((keyword) => !requiredSet.has(keyword.toLowerCase()));
  return { required, other };
}

export type ResumeCheckSectionKey = "documentSynopsisJson" | "dataIdentificationJson" | "lexicalAnalysisJson" | "semanticAnalysisJson";

export const RESUME_CHECK_SECTIONS: Array<{ key: ResumeCheckSectionKey; title: string; technicalTitle: string; description: string }> = [
  { key: "documentSynopsisJson", title: "ATS Compatibility", technicalTitle: "Document Synopsis", description: "How reliably an applicant tracking system can read the document." },
  { key: "dataIdentificationJson", title: "Resume Completeness", technicalTitle: "Data Identification", description: "Whether the contact details and core resume sections are present." },
  { key: "lexicalAnalysisJson", title: "Writing Quality", technicalTitle: "Lexical Analysis", description: "Language patterns that affect clarity, scanning, and credibility." },
  { key: "semanticAnalysisJson", title: "Career Impact", technicalTitle: "Semantic Analysis", description: "The role context, skills, outcomes, and evidence communicated by the resume." }
];

export function resumeCheckSections(check: ResumeCheck) {
  return RESUME_CHECK_SECTIONS
    .map((meta) => ({ meta, section: check[meta.key] }))
    .filter((item): item is { meta: (typeof RESUME_CHECK_SECTIONS)[number]; section: ResumeCheckSection } => Boolean(item.section));
}

const SEVERITY_ORDER = { high: 0, medium: 1, low: 2 } as const;

/** The three findings to fix first: high severity first, keeping the checker's order within a severity. */
export function topFindings(findings: ResumeCheckFinding[], count = 3): ResumeCheckFinding[] {
  return findings
    .map((finding, index) => ({ finding, index }))
    .sort((left, right) => SEVERITY_ORDER[left.finding.severity] - SEVERITY_ORDER[right.finding.severity] || left.index - right.index)
    .slice(0, count)
    .map(({ finding }) => finding);
}

export function scoreInterpretation(score: number, improvementCount: number): string {
  const count = improvementCount === 1 ? "1 improvement could make a big difference." : `${improvementCount} improvements could make a big difference.`;
  if (score >= 90) return improvementCount ? `Strong foundation — ${count}` : "Strong foundation — keep the evidence sharp and specific.";
  if (score >= 80) return improvementCount ? `Good foundation — ${count}` : "Good foundation — your resume is ready for a final polish.";
  if (score >= 60) return improvementCount ? `Promising foundation — ${count}` : "Promising foundation — a focused pass can make it more competitive.";
  return improvementCount ? `There are important gaps to address — ${count}` : "There are important gaps to address before you apply.";
}

export function checkItemStatusLabel(status: ResumeCheckSection["checks"][number]["status"]): string {
  if (status === "PASS") return "Detected";
  if (status === "FAIL") return "High priority";
  if (status === "WARNING") return "Needs attention";
  return "Not available";
}

function evidenceTexts(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === "string") return item;
      if (item && typeof item === "object" && "text" in item && typeof item.text === "string") return item.text;
      return null;
    })
    .filter((item): item is string => Boolean(item));
}

function metricNumber(section: ResumeCheckSection | null | undefined, key: string): number | null {
  const value = section?.metrics?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function unique(items: string[]): string[] {
  return [...new Set(items.map((item) => item.trim()).filter(Boolean))];
}

export function skillsOf(semantic: ResumeCheckSection | null | undefined) {
  return {
    hard: unique([...evidenceTexts(semantic?.hardSkills), ...evidenceTexts(semantic?.metrics?.hardSkillEvidence)]),
    soft: unique([...evidenceTexts(semantic?.softSkills), ...evidenceTexts(semantic?.metrics?.softSkillEvidence)])
  };
}

/** The headline numbers of a resume check: pages, words, sections, outcomes, and skills found. */
export function snapshotStats(check: ResumeCheck): Array<{ label: string; value: number }> {
  const document = check.documentSynopsisJson;
  const semantic = check.semanticAnalysisJson;
  const skills = skillsOf(semantic);
  return [
    { label: "Pages", value: metricNumber(document, "pageCount") },
    { label: "Words", value: metricNumber(document, "wordCount") },
    { label: "Sections", value: metricNumber(document, "sectionCount") },
    { label: "Measured outcomes", value: metricNumber(semantic, "achievementCount") },
    { label: "Hard skills", value: skills.hard.length || metricNumber(semantic, "hardSkillEvidence") },
    { label: "Soft skills", value: skills.soft.length || metricNumber(semantic, "softSkillEvidence") }
  ].filter((stat): stat is { label: string; value: number } => stat.value !== null && stat.value !== undefined);
}
