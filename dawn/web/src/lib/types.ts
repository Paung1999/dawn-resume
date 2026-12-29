export type UserPreferences = {
  targetRole: string | null;
  experienceLevel: string | null;
  industry: string | null;
};

export type User = {
  id: string;
  email: string;
  name: string;
  role: string;
  createdAt: string;
  /** Career preferences from Settings; included by /v1/auth/me. */
  preferences?: UserPreferences;
};

export type ResumeSummary = {
  id: string;
  name: string;
  sourceType: "BUILDER" | "IMPORTED";
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  createdAt: string;
  updatedAt: string;
  archivedAt?: string | null;
  /** Builder resumes only: the template the draft uses. */
  templateKey?: string;
};

export type Resume = ResumeSummary & {
  userId: string;
  contentJson: Record<string, unknown>;
  plainText: string;
};

export type BuilderContact = {
  name: string;
  headline?: string;
  country?: string;
  city?: string;
  postcode?: string;
  location?: string;
  phone?: string;
  email?: string;
  links?: Array<{ label: string; url: string }>;
};

import type { TemplateKey } from "@/lib/template-registry";
import type { FontKey } from "@/lib/font-registry";

export type BuilderEducationEntry = {
  id: string;
  degree?: string;
  institution?: string;
  fieldOfStudy?: string;
  location?: string;
  startDate?: string;
  endDate?: string;
  inProgress?: boolean;
  details?: string;
};

export type BuilderExperienceEntry = {
  id: string;
  title?: string;
  employer?: string;
  location?: string;
  employmentType?: string;
  startDate?: string;
  endDate?: string;
  current?: boolean;
  bullets?: string[];
};

export type BuilderSkillGroup = {
  id: string;
  category: string;
  items: string[];
};

export type BuilderProjectEntry = {
  id: string;
  name: string;
  role?: string;
  url?: string;
  startDate?: string;
  endDate?: string;
  technologies?: string[];
  bullets: string[];
  /** Legacy fields remain readable for drafts created before the new editor. */
  description?: string;
};

export type BuilderCertificationEntry = {
  id: string;
  name: string;
  issuer: string;
  issueDate?: string;
  expiryDate?: string;
  credentialId?: string;
  url?: string;
  /** Legacy field remains readable for previously saved content. */
  date?: string;
};

export type BuilderAwardEntry = {
  id: string;
  title: string;
  issuer?: string;
  date?: string;
  description?: string;
  /** Legacy fields remain readable for previously saved content. */
  name?: string;
  details?: string;
};

export type BuilderLanguageEntry = { id: string; language: string; proficiency: "native" | "fluent" | "professional" | "conversational" | "basic" };
export type BuilderCustomEntry = { id: string; title: string; subtitle?: string; startDate?: string; endDate?: string; bullets: string[] };
export type BuilderCustomSection = { id: string; title: string; entries: BuilderCustomEntry[] };

export const DEFAULT_PAGE_MARGIN = { top: 18, bottom: 18, left: 16, right: 16 } as const;

/** Mirrors defaultResumeLayout in api/src/modules/resumeBuilder/schema.ts. Used to preview templates before a resume exists. */
export const DEFAULT_BUILDER_LAYOUT: BuilderLayout = {
  templateKey: "classic",
  accentColor: "navy",
  typographyKey: "inter",
  boldBody: false,
  showPhoto: true,
  densityKey: "comfortable",
  sectionSpacing: 16,
  paragraphSpacing: 4,
  lineSpacing: 1.35,
  pageMargin: { ...DEFAULT_PAGE_MARGIN },
  spellcheckLanguage: "en-US",
  ignoredSpellcheckRules: [],
  spellcheckDictionaryWords: [],
  sectionOrder: ["summary", "experience", "education", "skills", "projects", "certifications", "awards", "languages"],
  atsSafe: true
};

export type BuilderContent = {
  contact: BuilderContact;
  summary: string;
  education: BuilderEducationEntry[];
  experience: BuilderExperienceEntry[];
  skills: BuilderSkillGroup[];
  projects: BuilderProjectEntry[];
  certifications: BuilderCertificationEntry[];
  awards: BuilderAwardEntry[];
  languages: BuilderLanguageEntry[];
  customSections: BuilderCustomSection[];
};

export type BuilderLayout = {
  templateKey: TemplateKey;
  accentColor: "slate" | "teal" | "navy" | "burgundy" | "forest" | string;
  typographyKey: FontKey;
  boldBody: boolean;
  /** Whether photo templates show the profile photo. Missing in drafts saved before photos existed, which means shown. */
  showPhoto?: boolean;
  densityKey: "compact" | "comfortable" | "airy";
  sectionSpacing: number;
  paragraphSpacing: number;
  lineSpacing: number;
  pageMargin: { top: number; bottom: number; left: number; right: number };
  spellcheckLanguage: "en-US" | "en-GB";
  ignoredSpellcheckRules: string[];
  spellcheckDictionaryWords: string[];
  sectionOrder: string[];
  atsSafe: boolean;
  /** The example resume this one was started from. The Builder shows its writing hints in empty fields. */
  exampleKey?: string;
};

export type BuilderResume = ResumeSummary & {
  sourceType: "BUILDER";
  content: BuilderContent;
  layout: BuilderLayout;
  plainText: string;
};

export type BuilderPreviewSection = {
  key: string;
  title: string;
  items: Array<{
    id: string;
    title?: string;
    subtitle?: string;
    /** Parts of the subtitle for jobs and education, for templates that place them separately. */
    org?: string;
    place?: string;
    field?: string;
    meta?: string;
    details?: string;
    bullets?: string[];
    technologies?: string[];
    /** Individual skill names, for templates that render skills as tags. */
    tags?: string[];
  }>;
};

export type BuilderPreview = {
  resume: Pick<BuilderResume, "id" | "name" | "sourceType" | "status" | "createdAt" | "updatedAt">;
  content: BuilderContent;
  layout: BuilderLayout;
  plainText: string;
  sections: BuilderPreviewSection[];
};

export type BuilderVersion = {
  id: string;
  versionNumber: number;
  label?: string | null;
  content: BuilderContent;
  layout: BuilderLayout;
  plainText: string;
  createdAt: string;
  createdBy?: string | null;
};

export type BuilderSkillSuggestion = {
  id: string;
  name: string;
  category?: string;
  rationale: string;
};

export type BuilderSkillSuggestions = {
  suggestions: BuilderSkillSuggestion[];
  summary: string;
  reviewRequired: true;
  source: "provider" | "deterministic" | "deterministic-fallback";
  notice?: string;
  generatedAt: string;
};

export type BuilderSummaryDraft = {
  id: string;
  title: string;
  text: string;
  rationale: string;
};

export type BuilderSummarySuggestions = {
  drafts: BuilderSummaryDraft[];
  reviewRequired: true;
  source: "provider" | "deterministic" | "deterministic-fallback";
  notice?: string;
  generatedAt: string;
};

export type BuilderExperienceSuggestions = {
  suggestions: Array<{ text: string; rationale: string }>;
  summary: string;
  reviewRequired: true;
  source: "provider" | "deterministic" | "deterministic-fallback";
  notice?: string;
  generatedAt: string;
};

export type BuilderSpellcheckIssue = {
  fieldId: string;
  offset: number;
  length: number;
  message: string;
  ruleId: string;
  replacements: string[];
};

export type BuilderResumeIssue = {
  id: string;
  severity: "error" | "warning";
  rule: string;
  message: string;
  location: {
    step: "heading" | "education" | "experience" | "skills" | "additional" | "summary";
    entryId?: string;
    field: string;
  };
};

export type BuilderSpellcheckResponse = {
  issues: BuilderSpellcheckIssue[];
};

export type ResumeFile = {
  id: string;
  fileName: string;
  mimeType: string;
  format: "PDF" | "DOCX" | "TXT";
  sizeBytes: number;
  pageCount?: number | null;
  extractionStatus: "PROCESSING" | "READY" | "FAILED";
  warnings?: string[] | null;
};

export type ResumePreview = {
  resume: Resume;
  file: ResumeFile | null;
  preview: {
    kind: "EXTRACTED_TEXT" | "STRUCTURED_CONTENT";
    text: string;
  };
};

/** What dawn read from an uploaded resume, for the user to review before creating a Builder resume. */
export type BuilderImportPreview = {
  sourceResume: { id: string; name: string };
  /** The text this import read from the uploaded file. */
  sourceText?: string;
  draft: BuilderContent;
  /** Text dawn could not place in a section. */
  unplaced: string[];
  warnings: string[];
  /** Sections the AI structured; the rest were read with dawn's rules. */
  aiSections: string[];
  source: "provider" | "deterministic" | "deterministic-fallback";
  notice?: string;
};

/** Keywords and AI rewordings for making a tailored copy of a checked Builder resume. */
export type TailorSuggestions = {
  base: {
    analysisId: string;
    resumeId: string;
    resumeName: string;
    versionNumber: number;
    checkedAt: string;
    jobDescriptionId: string;
    jobTitle: string;
    company?: string | null;
    content: BuilderContent;
    layout: BuilderLayout;
  };
  keywords: Array<{ term: string; importance: "required" | "general" | "preferred" }>;
  skillGroups: Array<{ id: string; category: string }>;
  bulletSuggestions: Array<{ keyword: string; experienceId: string; bulletIndex: number; original: string; text: string }>;
  source: "provider" | "deterministic" | "deterministic-fallback";
  notice?: string;
};

/** Router state the Builder reads to show a one-time banner after an import or tailoring. */
export type BuilderArrivalState = {
  notice: string;
  checkJob?: { id: string; title: string };
};

export type ResumeVersion = {
  id: string;
  versionNumber: number;
  createdAt: string;
  createdBy?: string | null;
};

export type ApplicationStatus = "SAVED" | "APPLIED" | "INTERVIEW" | "OFFER" | "REJECTED" | "WITHDRAWN";

export type JobDescription = {
  id: string;
  userId: string;
  title: string;
  company?: string | null;
  sourceText: string;
  normalizedText: string;
  metadataJson?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  // Application tracking. Dates are stored as midnight UTC; use the first 10 characters as the date.
  applicationStatus: ApplicationStatus;
  statusChangedAt: string;
  appliedAt?: string | null;
  followUpAt?: string | null;
  applicationNotes?: string | null;
  sentResumeId?: string | null;
  sentResume?: { id: string; name: string; sourceType: "BUILDER" | "IMPORTED" } | null;
  sentResumeVersion?: { versionNumber: number; label?: string | null } | null;
  /** The best finished check against this job. */
  bestCheck?: { analysisId: string; score: number } | null;
  coverLetter?: { id: string; updatedAt: string } | null;
};

export type CoverLetter = { id: string; body: string; resumeId?: string | null; updatedAt: string };

/** Name, contact line, and look at the top of a cover letter, taken from the resume it's based on. */
export type CoverLetterSender = {
  name: string;
  contactLine: string;
  typographyKey: string;
  accentColor: string;
};

export type CoverLetterDraft = {
  body: string;
  source: "provider" | "deterministic" | "deterministic-fallback";
  removedSentences: number;
  notice?: string;
};

export type ApplicationEvent = {
  id: string;
  fromStatus?: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  createdAt: string;
};

export type ApplicationUpdate = {
  status?: ApplicationStatus;
  appliedAt?: string | null;
  followUpAt?: string | null;
  notes?: string | null;
  sentResumeId?: string | null;
};

export type Recommendation = {
  id: string;
  severity: "low" | "medium" | "high";
  section: string;
  title: string;
  explanation: string;
  suggestedAction: string;
};

export type ScoreBreakdown = {
  keywordAlignment: number;
  skillsEvidence: number;
  achievementsClarity: number;
  structureReadability: number;
  jobCoverage: number;
};

/** One line of the job post, and the resume lines that support it. */
export type ProofRequirement = {
  text: string;
  importance: "required" | "general" | "preferred";
  status: "found" | "partly" | "missing" | "unclear";
  /** `places` are positions in MatchProof.places; empty means the term was not found. */
  terms: Array<{ term: string; isSkill: boolean; places: number[] }>;
};

/** One resume line, as a character range in the checked version's plainText. */
export type ProofPlace = { start: number; end: number; section: string | null; hasNumber: boolean };

export type MatchProof = { version: 1; requirements: ProofRequirement[]; places: ProofPlace[] };

export type Analysis = {
  id: string;
  userId: string;
  resumeId: string;
  resumeVersionId: string;
  jobDescriptionId: string;
  status: "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED" | "CANCELLED";
  overallScore?: number | null;
  scoreBreakdownJson?: ScoreBreakdown | null;
  matchedKeywordsJson?: string[] | null;
  missingKeywordsJson?: string[] | null;
  recommendationsJson?: Recommendation[] | null;
  scoringVersion: string;
  aiMetadataJson?: Record<string, unknown> | null;
  /** Only in the single-analysis endpoint. Null for checks made before proof was saved. */
  proofJson?: MatchProof | null;
  startedAt?: string | null;
  completedAt?: string | null;
  errorCode?: string | null;
  createdAt: string;
  updatedAt: string;
  /** Included by the list and single-analysis endpoints. */
  resume?: { name: string; sourceType: "BUILDER" | "IMPORTED" };
  resumeVersion?: { versionNumber: number; label?: string | null; contentJson?: unknown; layoutJson?: unknown; plainText?: string };
  jobDescription?: { title: string; company?: string | null };
};

export type ResumeCheckStatus = "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED" | "CANCELLED";

export type ResumeCheckItem = {
  id: string;
  label: string;
  status: "PASS" | "WARNING" | "FAIL" | "UNAVAILABLE";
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

export type ResumeCheckEvidence = {
  text: string;
  section?: string;
  confidence: number;
};

export type ResumeCheckSection = {
  score: number;
  checks: ResumeCheckItem[];
  metrics: Record<string, unknown>;
  aiSummary?: string | null;
  achievements?: ResumeCheckEvidence[];
  softSkills?: ResumeCheckEvidence[];
  hardSkills?: ResumeCheckEvidence[];
  findings?: ResumeCheckFinding[];
  needsReview?: boolean;
};

export type ResumeCheck = {
  id: string;
  userId: string;
  resumeId: string;
  resumeVersionId: string;
  status: ResumeCheckStatus;
  overallScore?: number | null;
  grade?: string | null;
  scoringVersion: string;
  parserVersion: string;
  documentSynopsisJson?: ResumeCheckSection | null;
  dataIdentificationJson?: ResumeCheckSection | null;
  lexicalAnalysisJson?: ResumeCheckSection | null;
  semanticAnalysisJson?: ResumeCheckSection | null;
  recommendationsJson?: ResumeCheckFinding[] | null;
  aiMetadataJson?: Record<string, unknown> | null;
  startedAt?: string | null;
  completedAt?: string | null;
  errorCode?: string | null;
  createdAt: string;
  updatedAt: string;
  resume?: Pick<ResumeSummary, "id" | "name" | "sourceType">;
  resumeVersion?: (Pick<ResumeVersion, "id" | "versionNumber" | "createdAt"> & { plainText?: string }) | null;
  /** Character ranges in the checked version's plainText. Only in the single-check endpoint. */
  linesWithoutResult?: Array<{ start: number; end: number }>;
};

export type BuilderResumeHealth = {
  overallScore: number;
  grade: string;
  documentSynopsis: ResumeCheckSection;
  dataIdentification: ResumeCheckSection;
  lexicalAnalysis: ResumeCheckSection;
  semanticAnalysis: ResumeCheckSection;
  recommendations: ResumeCheckFinding[];
  contentHash: string;
  reviewState: "not-checked" | "stale" | "current" | "unavailable";
  checkedAt?: string;
  aiReviewUnavailable: boolean;
  aiErrorMessage?: string;
  cached: boolean;
};

export type ResumeCheckStatusResponse = Pick<ResumeCheck, "id" | "status" | "overallScore" | "grade" | "errorCode" | "completedAt">;

export type AuthResponse = {
  user: User;
  accessToken: string;
};
