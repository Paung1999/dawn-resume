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

export type BuilderAssistanceInput = {
  resumeText: string;
  personName?: string;
  targetRole?: string;
  industry?: string;
};

export type BuilderExperienceAssistanceInput = {
  jobTitle?: string;
  employer?: string;
};

export interface ResumeAiProvider {
  extractJobDescription(input: string): Promise<JobExtraction>;
  analyzeResume(input: AnalysisInput): Promise<AiAnalysisResult>;
  analyzeResumeHealth(input: ResumeHealthInput): Promise<AiResumeHealthResult>;
  suggestBuilderSkills(input: BuilderAssistanceInput): Promise<BuilderSkillSuggestionsResult>;
  generateBuilderSummarySuggestions(input: BuilderAssistanceInput): Promise<BuilderSummarySuggestionsResult>;
  suggestBuilderExperience(input: BuilderExperienceAssistanceInput): Promise<BuilderExperienceSuggestionsResult>;
}
