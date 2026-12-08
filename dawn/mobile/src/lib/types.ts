/**
 * API types the mobile app uses. They mirror web/src/lib/types.ts. Web's file also pulls in its template registry
 * (which imports web-only components), so mobile cannot import it directly yet; add types here as screens need them,
 * copied from web so the two stay identical.
 */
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

/** What register, login, and refresh return to a client using the token transport. */
export type TokenSession = {
  user?: User;
  accessToken: string;
  refreshToken: string;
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

export type CheckStatus = "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED" | "CANCELLED";

export type Analysis = {
  id: string;
  userId: string;
  resumeId: string;
  resumeVersionId: string;
  jobDescriptionId: string;
  status: CheckStatus;
  overallScore?: number | null;
  scoreBreakdownJson?: ScoreBreakdown | null;
  matchedKeywordsJson?: string[] | null;
  missingKeywordsJson?: string[] | null;
  recommendationsJson?: Recommendation[] | null;
  scoringVersion: string;
  aiMetadataJson?: Record<string, unknown> | null;
  startedAt?: string | null;
  completedAt?: string | null;
  errorCode?: string | null;
  createdAt: string;
  updatedAt: string;
  /** Included by the list and single-analysis endpoints. */
  resume?: { name: string; sourceType: "BUILDER" | "IMPORTED" };
  resumeVersion?: { versionNumber: number; label?: string | null };
  jobDescription?: { title: string; company?: string | null };
};

export type ResumeCheckItem = {
  id: string;
  label: string;
  status: "PASS" | "WARNING" | "FAIL" | "UNAVAILABLE";
  score: number;
  message: string;
  evidence: string[];
};

export type ResumeCheckEvidence = {
  text: string;
  section?: string;
  confidence: number;
};

export type ResumeCheckFinding = {
  id: string;
  severity: "low" | "medium" | "high";
  section: string;
  title: string;
  explanation: string;
  suggestedAction: string;
  evidence: ResumeCheckEvidence[];
  needsReview: boolean;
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
  status: CheckStatus;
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
  resumeVersion?: { id: string; versionNumber: number; createdAt: string } | null;
};
