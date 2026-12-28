export type ResumeCheckerSource = {
  sourceType: "BUILDER" | "IMPORTED";
  format?: "PDF" | "DOCX" | "TXT";
  sizeBytes?: number;
  pageCount?: number | null;
  warnings?: string[];
};

export type ResumeCheckStatus = "PASS" | "WARNING" | "FAIL" | "UNAVAILABLE";

export type ResumeCheckItem = {
  id: string;
  label: string;
  status: ResumeCheckStatus;
  score: number;
  message: string;
  evidence: string[];
};

export type ResumeCheckFinding = {
  id: string;
  severity: "low" | "medium" | "high";
  section: string;
  title: string;
  explanation: string;
  suggestedAction: string;
  evidence: Array<{ text: string; section?: string; confidence: number }>;
  needsReview: boolean;
};

export type ResumeCheckerDeterministicResult = {
  documentSynopsis: {
    score: number;
    checks: ResumeCheckItem[];
    metrics: Record<string, unknown>;
  };
  dataIdentification: {
    score: number;
    checks: ResumeCheckItem[];
    metrics: Record<string, unknown>;
  };
  lexicalAnalysis: {
    score: number;
    checks: ResumeCheckItem[];
    metrics: Record<string, unknown>;
  };
  semanticAnalysis: {
    score: number;
    checks: ResumeCheckItem[];
    metrics: Record<string, unknown>;
  };
  recommendations: ResumeCheckFinding[];
};

const sectionPatterns: Record<string, RegExp> = {
  summary: /(?:professional\s+summary|summary|profile|objective)/i,
  experience: /(?:work\s+experience|professional\s+experience|experience|employment|work\s+history)/i,
  education: /education|academic/i,
  skills: /(?:skills|technical\s+skills|technologies|competencies|tools)/i,
  projects: /projects|portfolio/i,
  certifications: /certifications?|licenses?/i
};

const actionVerbs = [
  "built", "created", "designed", "developed", "delivered", "drove", "implemented",
  "improved", "increased", "reduced", "launched", "led", "managed", "optimized",
  "automated", "coordinated", "migrated", "resolved", "shipped", "streamlined"
];

const hardSkillTerms = [
  "javascript", "typescript", "react", "react native", "node.js", "node", "express",
  "python", "java", "sql", "postgresql", "mysql", "mongodb", "aws", "azure", "gcp",
  "docker", "kubernetes", "graphql", "rest", "figma", "excel", "tableau", "power bi",
  "git", "terraform", "machine learning", "data analysis", "accounting", "ifrs"
];

const softSkillTerms = [
  "leadership", "communication", "collaboration", "teamwork", "problem solving",
  "stakeholder management", "adaptability", "mentoring", "planning", "coordination",
  "attention to detail", "critical thinking"
];

const stopWords = new Set([
  "about", "after", "again", "also", "and", "are", "because", "been", "being",
  "from", "have", "into", "more", "only", "that", "their", "there", "these",
  "they", "this", "those", "through", "with", "your", "you", "the", "for",
  "our", "was", "were", "who", "will", "would", "role", "work", "years", "year"
]);

function wordsOf(text: string) {
  return text.match(/[A-Za-z][A-Za-z0-9+#.'&/-]*/g) ?? [];
}

function linesOf(text: string) {
  return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

function sentencesOf(text: string) {
  return text.split(/[.!?]+/).map((sentence) => sentence.trim()).filter(Boolean);
}

function hasAny(text: string, terms: string[]) {
  const normalized = text.toLowerCase();
  return terms.some((term) => normalized.includes(term.toLowerCase()));
}

function statusFor(score: number, warningAt = 75): ResumeCheckStatus {
  if (score >= warningAt) return "PASS";
  if (score >= 50) return "WARNING";
  return "FAIL";
}

function average(items: ResumeCheckItem[]) {
  return Math.round(items.reduce((total, item) => total + item.score, 0) / Math.max(items.length, 1));
}

function evidence(text: string, section?: string) {
  return [{ text: text.slice(0, 500), ...(section ? { section } : {}), confidence: 0.95 }];
}

function countSyllables(word: string) {
  const normalized = word.toLowerCase().replace(/[^a-z]/g, "");
  if (normalized.length <= 3) return 1;
  const groups = normalized.replace(/(?:e|ed|es)$/i, "").match(/[aeiouy]+/g);
  return Math.max(1, groups?.length ?? 1);
}

function readingLevel(words: string[], sentences: string[]) {
  if (!words.length || !sentences.length) return null;
  const syllables = words.reduce((total, word) => total + countSyllables(word), 0);
  return Math.round((0.39 * words.length / sentences.length + 11.8 * syllables / words.length - 15.59) * 10) / 10;
}

function topWords(words: string[]) {
  const counts = new Map<string, number>();
  words.forEach((word) => {
    const normalized = word.toLowerCase();
    if (normalized.length < 4 || stopWords.has(normalized)) return;
    counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
  });
  return [...counts.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, 5)
    .map(([word, count]) => ({ word, count }));
}

function matchingTerms(text: string, terms: string[]) {
  // Whole words only: "github.com" is not Git, and "JavaScript" is not Java.
  return terms.filter((term) => new RegExp("(?<![a-z0-9])" + term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![a-z0-9])", "i").test(text));
}

function achievementLines(text: string) {
  return linesOf(text).filter((line) => /\d|%|\$|€|£/.test(line) && hasAny(line, actionVerbs));
}

export function gradeForScore(score: number) {
  if (score >= 95) return "A+";
  if (score >= 90) return "A";
  if (score >= 80) return "B";
  if (score >= 70) return "C";
  if (score >= 60) return "D";
  return "F";
}

export function runResumeCheckerScoring(text: string, source: ResumeCheckerSource): ResumeCheckerDeterministicResult {
  const words = wordsOf(text);
  const lines = linesOf(text);
  const sentences = sentencesOf(text);
  const normalized = text.toLowerCase();
  const sections = Object.fromEntries(Object.entries(sectionPatterns).map(([key, pattern]) => [key, pattern.test(text)]));
  const sectionCount = Object.values(sections).filter(Boolean).length;
  const warnings = source.warnings ?? [];
  const achievementEvidence = achievementLines(text);
  const hardSkillEvidence = matchingTerms(text, hardSkillTerms);
  const softSkillEvidence = matchingTerms(text, softSkillTerms);
  const quantifiedDataCount = (text.match(/(?:\d+(?:\.\d+)?\s?%|\$|€|£|\b\d+(?:\.\d+)?\b)/g) ?? []).length;
  const pronounCount = (normalized.match(/\b(i|me|my|mine|we|our|ours)\b/g) ?? []).length;
  const actionVerbCount = actionVerbs.filter((verb) => new RegExp("\\b" + verb + "\\b", "i").test(text)).length;
  const uniqueWordRatio = words.length ? new Set(words.map((word) => word.toLowerCase())).size / words.length : 0;
  const level = readingLevel(words, sentences);

  const documentChecks: ResumeCheckItem[] = [
    {
      id: "extractable-text",
      label: "Extractable text",
      status: words.length >= 60 ? "PASS" : words.length >= 20 ? "WARNING" : "FAIL",
      score: words.length >= 60 ? 100 : words.length >= 20 ? 60 : 20,
      message: words.length >= 60 ? "The resume contains enough readable text for analysis." : "The extracted resume text is unusually short.",
      evidence: []
    },
    {
      id: "file-type",
      label: "File type",
      status: source.format || source.sourceType === "BUILDER" ? "PASS" : "UNAVAILABLE",
      score: source.format || source.sourceType === "BUILDER" ? 100 : 70,
      message: source.format ? "The source format is supported." : "The source format was not available.",
      evidence: []
    },
    {
      id: "page-count",
      label: "Page count",
      status: source.pageCount == null ? "UNAVAILABLE" : source.pageCount <= 2 ? "PASS" : source.pageCount <= 3 ? "WARNING" : "FAIL",
      score: source.pageCount == null ? 70 : source.pageCount <= 2 ? 100 : source.pageCount <= 3 ? 65 : 35,
      message: source.pageCount == null ? "Page count is unavailable for this source." : "The resume contains " + source.pageCount + " page(s).",
      evidence: []
    },
    {
      id: "word-count",
      label: "Word count",
      status: words.length >= 250 && words.length <= 900 ? "PASS" : words.length >= 120 && words.length <= 1500 ? "WARNING" : "FAIL",
      score: words.length >= 250 && words.length <= 900 ? 100 : words.length >= 120 && words.length <= 1500 ? 65 : 35,
      message: "The resume contains " + words.length + " words.",
      evidence: []
    },
    {
      id: "parser-warnings",
      label: "Parser warnings",
      status: warnings.length ? "WARNING" : "PASS",
      score: warnings.length ? 55 : 100,
      message: warnings.length ? warnings.slice(0, 2).join(" ") : "No extraction warnings were reported.",
      evidence: warnings.slice(0, 3)
    },
    {
      id: "resume-sections",
      label: "Resume sections",
      status: sectionCount >= 4 ? "PASS" : sectionCount >= 2 ? "WARNING" : "FAIL",
      score: Math.min(100, Math.round(sectionCount / 6 * 100)),
      message: "Detected " + sectionCount + " common resume section(s).",
      evidence: Object.entries(sections).filter(([, found]) => found).map(([key]) => key)
    }
  ];

  const dataDefinitions: Array<[string, boolean, string, string]> = [
    ["name", /^[A-Z][^\n]{1,80}/.test(text), "Full name", "A name-like heading was detected."],
    ["email", /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text), "Email address", "An email address was detected."],
    ["phone", /(?:\+?\d[\d\s().-]{7,}\d)/.test(text), "Phone number", "A phone number was detected."],
    ["linkedin", /linkedin\.com\//i.test(text), "LinkedIn URL", "A LinkedIn profile URL was detected."],
    ["summary", sections.summary, "Professional summary", "A summary/profile section was detected."],
    ["experience", sections.experience, "Work history", "A work history section was detected."],
    ["education", sections.education, "Education", "An education section was detected."],
    ["skills", sections.skills, "Skills", "A skills section was detected."]
  ];
  const dataChecks: ResumeCheckItem[] = dataDefinitions.map(([id, found, label, message]) => ({
    id,
    label,
    status: found ? "PASS" as const : "WARNING" as const,
    score: found ? 100 : 40,
    message: found ? message : "This item was not detected confidently.",
    evidence: []
  }));

  const lexicalChecks: ResumeCheckItem[] = [
    {
      id: "personal-pronouns",
      label: "Personal pronouns",
      status: pronounCount <= 4 ? "PASS" : pronounCount <= 10 ? "WARNING" : "FAIL",
      score: pronounCount <= 4 ? 100 : pronounCount <= 10 ? 70 : 45,
      message: "Detected " + pronounCount + " first-person pronoun(s).",
      evidence: []
    },
    {
      id: "quantified-data",
      label: "Numericized data",
      status: quantifiedDataCount >= 4 ? "PASS" : quantifiedDataCount > 0 ? "WARNING" : "FAIL",
      score: quantifiedDataCount >= 4 ? 100 : quantifiedDataCount > 0 ? 65 : 35,
      message: "Detected " + quantifiedDataCount + " quantified value(s).",
      evidence: []
    },
    {
      id: "vocabulary-level",
      label: "Vocabulary variety",
      status: uniqueWordRatio >= 0.45 ? "PASS" : uniqueWordRatio >= 0.3 ? "WARNING" : "FAIL",
      score: Math.min(100, Math.round(uniqueWordRatio * 150)),
      message: "Unique-word ratio is " + Math.round(uniqueWordRatio * 100) + "%.",
      evidence: []
    },
    {
      id: "reading-level",
      label: "Reading level",
      status: level == null ? "UNAVAILABLE" : level <= 14 ? "PASS" : level <= 18 ? "WARNING" : "FAIL",
      score: level == null ? 70 : level <= 14 ? 100 : level <= 18 ? 70 : 45,
      message: level == null ? "Reading level could not be estimated." : "Estimated reading level is " + level + ".",
      evidence: []
    },
    {
      id: "action-language",
      label: "Action language",
      status: actionVerbCount >= 5 ? "PASS" : actionVerbCount > 0 ? "WARNING" : "FAIL",
      score: actionVerbCount >= 5 ? 100 : actionVerbCount > 0 ? 65 : 35,
      message: "Detected " + actionVerbCount + " distinct action verb(s).",
      evidence: actionVerbs.filter((verb) => new RegExp("\\b" + verb + "\\b", "i").test(text))
    }
  ];

  const achievementScore = achievementEvidence.length >= 5 ? 100 : achievementEvidence.length >= 3 ? 85 : achievementEvidence.length > 0 ? 60 : 30;
  const hardSkillScore = hardSkillEvidence.length >= 5 ? 100 : hardSkillEvidence.length >= 2 ? 80 : hardSkillEvidence.length ? 60 : 35;
  const softSkillScore = softSkillEvidence.length >= 3 ? 100 : softSkillEvidence.length ? 70 : 45;
  const roleClarityScore = sections.summary && sections.experience ? 100 : sections.experience ? 70 : 35;
  const semanticChecks: ResumeCheckItem[] = [
    {
      id: "measurable-achievements",
      label: "Measurable achievements",
      status: statusFor(achievementScore),
      score: achievementScore,
      message: "Found " + achievementEvidence.length + " achievement line(s) with measurable signals.",
      evidence: achievementEvidence.slice(0, 5)
    },
    {
      id: "hard-skills",
      label: "Hard skills",
      status: statusFor(hardSkillScore),
      score: hardSkillScore,
      message: "Found " + hardSkillEvidence.length + " recognizable hard-skill term(s).",
      evidence: hardSkillEvidence.slice(0, 12)
    },
    {
      id: "soft-skills",
      label: "Soft skills",
      status: statusFor(softSkillScore),
      score: softSkillScore,
      message: "Found " + softSkillEvidence.length + " soft-skill term(s).",
      evidence: softSkillEvidence.slice(0, 8)
    },
    {
      id: "role-clarity",
      label: "Role clarity",
      status: statusFor(roleClarityScore),
      score: roleClarityScore,
      message: sections.summary && sections.experience ? "Summary and work history provide a clear role context." : "The role context is incomplete.",
      evidence: []
    }
  ];

  const semanticScore = average(semanticChecks);
  const skillEfficiencyRatio = Math.round((hardSkillEvidence.length + softSkillEvidence.length) / Math.max(words.length / 100, 1) * 100) / 100;
  const recommendations: ResumeCheckFinding[] = [];
  if (!sections.summary) recommendations.push({
    id: "missing-summary",
    severity: "medium",
    section: "Data Identification",
    title: "Add a professional summary",
    explanation: "A short summary helps the reader understand your role, level, and strongest value quickly.",
    suggestedAction: "Add two or three truthful lines tailored to the kind of role you want.",
    evidence: [],
    needsReview: false
  });
  if (!/email/i.test(text) && !/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text)) recommendations.push({
    id: "missing-email",
    severity: "high",
    section: "Data Identification",
    title: "Make your email easy to detect",
    explanation: "No email address was confidently detected in the extracted resume text.",
    suggestedAction: "Place a plain-text email near your name and avoid putting it only inside an image.",
    evidence: [],
    needsReview: true
  });
  if (achievementEvidence.length < 3) recommendations.push({
    id: "add-measurable-results",
    severity: "high",
    section: "Semantic Analysis",
    title: "Add more measurable results",
    explanation: "The resume has limited evidence of outcomes that can be measured.",
    suggestedAction: "Add truthful percentages, volume, time saved, revenue, quality, or scale to relevant bullets.",
    evidence: achievementEvidence.slice(0, 3).map((item) => ({ text: item, section: "Experience", confidence: 0.95 })),
    needsReview: false
  });
  if (!source.format && source.sourceType !== "BUILDER") recommendations.push({
    id: "source-format-unknown",
    severity: "low",
    section: "Document Synopsis",
    title: "Review the original file format",
    explanation: "The check could not confirm the source format.",
    suggestedAction: "Use a selectable-text PDF or DOCX when applying.",
    evidence: [],
    needsReview: true
  });

  return {
    documentSynopsis: {
      score: average(documentChecks),
      checks: documentChecks,
      metrics: {
        wordCount: words.length,
        characterCount: text.length,
        pageCount: source.pageCount ?? null,
        fileSizeBytes: source.sizeBytes ?? null,
        format: source.format ?? null,
        sectionCount,
        parserWarnings: warnings
      }
    },
    dataIdentification: {
      score: average(dataChecks),
      checks: dataChecks,
      metrics: {
        emailDetected: dataChecks.find((check) => check.id === "email")?.status === "PASS",
        phoneDetected: dataChecks.find((check) => check.id === "phone")?.status === "PASS",
        linkedinDetected: dataChecks.find((check) => check.id === "linkedin")?.status === "PASS",
        sections
      }
    },
    lexicalAnalysis: {
      score: average(lexicalChecks),
      checks: lexicalChecks,
      metrics: {
        personalPronounCount: pronounCount,
        quantifiedDataCount,
        actionVerbCount,
        uniqueWordRatio: Math.round(uniqueWordRatio * 100) / 100,
        readingLevel: level,
        commonWords: topWords(words)
      }
    },
    semanticAnalysis: {
      score: semanticScore,
      checks: semanticChecks,
      metrics: {
        baseScore: semanticScore,
        achievementCount: achievementEvidence.length,
        achievementEvidence,
        hardSkillEvidence,
        softSkillEvidence,
        skillEfficiencyRatio
      }
    },
    recommendations
  };
}
