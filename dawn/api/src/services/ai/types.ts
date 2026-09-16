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

const resumeContactSchema = z.object({
  name: z.string().default(""),
  headline: z.string().default(""),
  email: z.string().default(""),
  phone: z.string().default(""),
  location: z.string().default(""),
  website: z.string().default(""),
  linkedin: z.string().default(""),
  github: z.string().default("")
});

const resumeExperienceSchema = z.object({
  company: z.string().default(""),
  title: z.string().default(""),
  location: z.string().default(""),
  startDate: z.string().default(""),
  endDate: z.string().default(""),
  current: z.boolean().default(false),
  bullets: z.array(z.string()).default([])
});

const resumeEducationSchema = z.object({
  school: z.string().default(""),
  degree: z.string().default(""),
  location: z.string().default(""),
  startDate: z.string().default(""),
  endDate: z.string().default(""),
  details: z.string().default("")
});

const resumeProjectSchema = z.object({
  name: z.string().default(""),
  description: z.string().default(""),
  link: z.string().default(""),
  bullets: z.array(z.string()).default([])
});

export const structuredResumeSchema = z.object({
  contact: resumeContactSchema.default({}),
  summary: z.string().default(""),
  experience: z.array(resumeExperienceSchema).default([]),
  education: z.array(resumeEducationSchema).default([]),
  skills: z.array(z.object({ category: z.string().default(""), items: z.array(z.string()).default([]) })).default([]),
  projects: z.array(resumeProjectSchema).default([]),
  certifications: z.array(z.string()).default([]),
  awards: z.array(z.string()).default([]),
  languages: z.array(z.string()).default([]),
  customSections: z.array(z.record(z.any())).default([])
});

export type StructuredResume = z.infer<typeof structuredResumeSchema>;

export type AnalysisInput = {
  resumeText: string;
  jobDescriptionText: string;
  deterministicSignals: {
    matchedKeywords: string[];
    missingKeywords: string[];
    sectionChecks: Record<string, boolean>;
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

export interface ResumeAiProvider {
  extractJobDescription(input: string): Promise<JobExtraction>;
  extractResume(input: string): Promise<StructuredResume>;
  analyzeResume(input: AnalysisInput): Promise<AiAnalysisResult>;
  analyzeResumeHealth(input: ResumeHealthInput): Promise<AiResumeHealthResult>;
}
