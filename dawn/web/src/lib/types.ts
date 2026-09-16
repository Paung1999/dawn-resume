export type User = {
  id: string;
  email: string;
  name: string;
  role: string;
  createdAt: string;
};

export type ResumeSummary = {
  id: string;
  name: string;
  sourceType: "BUILDER" | "IMPORTED";
  templateKey: string;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  createdAt: string;
  updatedAt: string;
  archivedAt?: string | null;
};

export type Resume = ResumeSummary & {
  userId: string;
  contentJson: Record<string, unknown>;
  plainText: string;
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

export type ResumeVersion = {
  id: string;
  versionNumber: number;
  createdAt: string;
  createdBy?: string | null;
};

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
  startedAt?: string | null;
  completedAt?: string | null;
  errorCode?: string | null;
  createdAt: string;
  updatedAt: string;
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
  resume?: Pick<ResumeSummary, "id" | "name" | "sourceType" | "templateKey"> | Pick<ResumeSummary, "id" | "name" | "sourceType">;
  resumeVersion?: Pick<ResumeVersion, "id" | "versionNumber" | "createdAt"> | null;
};

export type ResumeCheckStatusResponse = Pick<ResumeCheck, "id" | "status" | "overallScore" | "grade" | "errorCode" | "completedAt">;

export type AuthResponse = {
  user: User;
  accessToken: string;
  refreshToken: string;
};
