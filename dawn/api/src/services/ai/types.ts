import { z } from "zod";

export const recommendationSchema = z.object({
  id: z.string(),
  severity: z.enum(["low", "medium", "high"]),
  section: z.string(),
  title: z.string(),
  explanation: z.string(),
  suggestedAction: z.string()
});

export const aiAnalysisResultSchema = z.object({
  score: z.number().int().min(0).max(100),
  summary: z.string(),
  matchedKeywords: z.array(z.string()).max(100),
  missingKeywords: z.array(z.string()).max(100),
  breakdown: z.object({
    keywordAlignment: z.number().int().min(0).max(100),
    skillsEvidence: z.number().int().min(0).max(100),
    achievementsClarity: z.number().int().min(0).max(100),
    structureReadability: z.number().int().min(0).max(100),
    jobCoverage: z.number().int().min(0).max(100)
  }),
  recommendations: z.array(recommendationSchema).max(30)
});

export type AiAnalysisResult = z.infer<typeof aiAnalysisResultSchema>;

export const resumeEvidenceSchema = z.object({
  text: z.string().min(1).max(500),
  section: z.string().max(100).optional(),
  confidence: z.number().min(0).max(1)
});

export const resumeHealthFindingSchema = z.object({
  id: z.string(),
  severity: z.enum(["low", "medium", "high"]),
  section: z.string(),
  title: z.string(),
  explanation: z.string(),
  suggestedAction: z.string(),
  evidence: z.array(resumeEvidenceSchema).max(8),
  needsReview: z.boolean()
});

export const aiResumeHealthResultSchema = z.object({
  score: z.number().int().min(0).max(100),
  summary: z.string(),
  achievements: z.array(resumeEvidenceSchema).max(50),
  softSkills: z.array(resumeEvidenceSchema).max(50),
  hardSkills: z.array(resumeEvidenceSchema).max(100),
  findings: z.array(resumeHealthFindingSchema).max(30),
  needsReview: z.boolean()
});

export type AiResumeHealthResult = z.infer<typeof aiResumeHealthResultSchema>;

export type JobExtraction = {
  title?: string;
  company?: string;
  location?: string;
  seniority?: string;
  skills: string[];
  responsibilities: string[];
  qualifications: string[];
};

export type AnalysisInput = {
  resumeText: string;
  jobDescriptionText: string;
  deterministicSignals: {
    matchedKeywords: string[];
    missingKeywords: string[];
    /** Missing keywords the job lists as required; the most important gaps. */
    requiredMissingKeywords?: string[];
    sectionChecks: Record<string, boolean>;
    /** dawn's rule-based scores, given to the provider as context. */
    deterministicScore?: number;
    deterministicBreakdown?: AiAnalysisResult["breakdown"];
  };
};

export type ResumeHealthInput = {
  resumeText: string;
  deterministicSignals: {
    documentSynopsis: Record<string, unknown>;
    dataIdentification: Record<string, unknown>;
    lexicalAnalysis: Record<string, unknown>;
    semanticAnalysis: Record<string, unknown>;
  };
};

export const builderSkillSuggestionSchema = z.object({
  name: z.string().trim().min(1).max(120),
  category: z.string().trim().max(100).optional(),
  rationale: z.string().trim().min(1).max(300)
}).strict();

export const aiBuilderSkillSuggestionsSchema = z.object({
  suggestions: z.array(builderSkillSuggestionSchema).max(12),
  summary: z.string().trim().max(500)
}).strict();

export type BuilderSkillSuggestionsResult = z.infer<typeof aiBuilderSkillSuggestionsSchema>;
export type BuilderSkillSuggestion = z.infer<typeof builderSkillSuggestionSchema> & { id: string };
export type AiBuilderSkillSuggestions = {
  suggestions: BuilderSkillSuggestion[];
  summary: string;
  reviewRequired: true;
};

export const builderSummaryDraftSchema = z.object({
  title: z.string().trim().min(1).max(100),
  text: z.string().trim().min(20).max(900),
  rationale: z.string().trim().min(1).max(300)
}).strict();

export const aiBuilderSummarySuggestionsSchema = z.object({
  // Accept a larger candidate set so backend validation can drop bad drafts before returning up to three.
  // Empty is valid when the supplied resume does not support a grounded draft.
  drafts: z.array(builderSummaryDraftSchema).max(12)
}).strict();

export const aiBuilderExperienceSuggestionsSchema = z.object({
  suggestions: z.array(z.object({
    text: z.string().trim().min(20).max(280),
    rationale: z.string().trim().min(1).max(200)
  }).strict()).max(5),
  summary: z.string().trim().max(300)
}).strict();
export type BuilderExperienceSuggestionsResult = z.infer<typeof aiBuilderExperienceSuggestionsSchema>;
export type AiBuilderExperienceSuggestions = BuilderExperienceSuggestionsResult & { reviewRequired: true };

export type BuilderSummarySuggestionsResult = z.infer<typeof aiBuilderSummarySuggestionsSchema>;
export type BuilderSummaryDraft = z.infer<typeof builderSummaryDraftSchema> & { id: string };
export type AiBuilderSummarySuggestions = {
  drafts: BuilderSummaryDraft[];
  reviewRequired: true;
};

// Resume import: the AI sorts an uploaded resume's text into Builder sections. Providers often send
// null for missing values, so every field accepts null and is read as "not found". Extra keys are ignored.
const aiImportText = z.string().nullish().transform((value) => value ?? undefined);
const aiImportList = z.array(z.string()).nullish().transform((value) => value ?? []);

export const aiResumeImportSchema = z.object({
  contact: z.object({
    name: aiImportText,
    headline: aiImportText,
    location: aiImportText,
    phone: aiImportText,
    email: aiImportText,
    links: z.array(z.object({ label: aiImportText, url: aiImportText })).max(10).nullish()
  }).nullish(),
  summary: aiImportText,
  experience: z.array(z.object({
    title: aiImportText,
    employer: aiImportText,
    location: aiImportText,
    startDate: aiImportText,
    endDate: aiImportText,
    current: z.boolean().nullish(),
    bullets: aiImportList
  })).max(50).nullish(),
  education: z.array(z.object({
    degree: aiImportText,
    fieldOfStudy: aiImportText,
    institution: aiImportText,
    location: aiImportText,
    startDate: aiImportText,
    endDate: aiImportText,
    details: aiImportText
  })).max(30).nullish(),
  skills: z.array(z.object({ category: aiImportText, items: aiImportList })).max(30).nullish(),
  projects: z.array(z.object({ name: aiImportText, role: aiImportText, url: aiImportText, technologies: aiImportList, bullets: aiImportList })).max(30).nullish(),
  certifications: z.array(z.object({ name: aiImportText, issuer: aiImportText, issueDate: aiImportText })).max(30).nullish(),
  awards: z.array(z.object({ title: aiImportText, issuer: aiImportText, date: aiImportText, description: aiImportText })).max(30).nullish(),
  languages: z.array(z.object({ language: aiImportText, proficiency: aiImportText })).max(30).nullish()
});

export type AiResumeImport = z.infer<typeof aiResumeImportSchema>;

export type ResumeImportInput = { resumeText: string };

// Tailoring: the AI rewords existing bullets to use a job's term. Results are grounded by the caller.
export type KeywordBulletsInput = {
  jobTitle: string;
  keywords: string[];
  bullets: Array<{ ref: string; text: string }>;
};

export const aiKeywordBulletsSchema = z.object({
  suggestions: z.array(z.object({
    keyword: z.string().nullish(),
    ref: z.string().nullish(),
    text: z.string().nullish()
  })).max(60).nullish().transform((value) => value ?? [])
});

export type AiKeywordBullets = z.infer<typeof aiKeywordBulletsSchema>;

// Cover letters: the AI writes the body paragraphs only. The caller grounds every sentence.
export type CoverLetterInput = {
  resumeText: string;
  jobTitle: string;
  company?: string;
  jobText: string;
  /** Job keywords the resume already contains. */
  matchedKeywords: string[];
};

export const aiCoverLetterSchema = z.object({
  paragraphs: z.array(z.string()).max(8).nullish().transform((value) => value ?? [])
});

export type AiCoverLetter = z.infer<typeof aiCoverLetterSchema>;

export type BuilderAssistanceInput = {
  resumeText: string;
  personName?: string;
  targetRole?: string;
  industry?: string;
  /** From the user's career preferences, e.g. "Senior". Context only, not a claim about the user. */
  experienceLevel?: string;
};

export type BuilderExperienceAssistanceInput = {
  jobTitle?: string;
  employer?: string;
  employmentType?: string;
  /** True when the person still works in this role, so bullets can use the present tense. */
  current?: boolean;
  /** Bullets already written for this entry. Suggestions must not repeat them. */
  existingBullets?: string[];
  /** The rest of the resume, for grounding details such as skills and tools. */
  resumeText?: string;
  industry?: string;
  /** From the user's career preferences, e.g. "Senior". Context only, not a claim about the user. */
  experienceLevel?: string;
};

export interface ResumeAiProvider {
  extractJobDescription(input: string): Promise<JobExtraction>;
  analyzeResume(input: AnalysisInput): Promise<AiAnalysisResult>;
  analyzeResumeHealth(input: ResumeHealthInput): Promise<AiResumeHealthResult>;
  suggestBuilderSkills(input: BuilderAssistanceInput): Promise<BuilderSkillSuggestionsResult>;
  generateBuilderSummarySuggestions(input: BuilderAssistanceInput): Promise<BuilderSummarySuggestionsResult>;
  suggestBuilderExperience(input: BuilderExperienceAssistanceInput): Promise<BuilderExperienceSuggestionsResult>;
  /** Sorts uploaded resume text into Builder sections, copying text exactly. Results are grounded by the caller. */
  structureResumeImport(input: ResumeImportInput): Promise<AiResumeImport>;
  /** Rewords existing bullets to use the job's terms. Results are grounded by the caller. */
  suggestKeywordBullets(input: KeywordBulletsInput): Promise<AiKeywordBullets>;
  /** Drafts cover letter body paragraphs. Every sentence is grounded by the caller. */
  draftCoverLetter(input: CoverLetterInput): Promise<AiCoverLetter>;
}
