import type { AiResumeHealthResult } from "../ai/types";
import { gradeForScore, type ResumeCheckerDeterministicResult } from "./scoring";

export type ResumeHealthAnalysisResult = {
  overallScore: number;
  grade: string;
  documentSynopsis: ResumeCheckerDeterministicResult["documentSynopsis"];
  dataIdentification: ResumeCheckerDeterministicResult["dataIdentification"];
  lexicalAnalysis: ResumeCheckerDeterministicResult["lexicalAnalysis"];
  semanticAnalysis: ResumeCheckerDeterministicResult["semanticAnalysis"] & {
    aiSummary: string | null;
    achievements: AiResumeHealthResult["achievements"];
    softSkills: AiResumeHealthResult["softSkills"];
    hardSkills: AiResumeHealthResult["hardSkills"];
    findings: AiResumeHealthResult["findings"];
    needsReview: boolean;
  };
  recommendations: ResumeCheckerDeterministicResult["recommendations"];
  aiMetadata: {
    provider: string;
    aiAvailable: boolean;
    aiErrorCode: string | null;
    scoringMode: "deterministic-plus-ai" | "deterministic-fallback";
    deterministicScore: number;
  };
};

/** Shared merger for uploaded and builder resumes; score weights match the existing checker pipeline. */
export function combineResumeHealthScoring(
  deterministic: ResumeCheckerDeterministicResult,
  ai: AiResumeHealthResult | undefined,
  provider: string,
  aiErrorCode?: string
): ResumeHealthAnalysisResult {
  const semanticScore = ai
    ? Math.round(deterministic.semanticAnalysis.score * 0.35 + ai.score * 0.65)
    : deterministic.semanticAnalysis.score;
  const deterministicScore = Math.round(
    deterministic.documentSynopsis.score * 0.2 +
    deterministic.dataIdentification.score * 0.25 +
    deterministic.lexicalAnalysis.score * 0.25 +
    deterministic.semanticAnalysis.score * 0.3
  );
  const overallScore = Math.max(0, Math.min(100, Math.round(
    deterministic.documentSynopsis.score * 0.2 +
    deterministic.dataIdentification.score * 0.25 +
    deterministic.lexicalAnalysis.score * 0.25 +
    semanticScore * 0.3
  )));

  return {
    overallScore,
    grade: gradeForScore(overallScore),
    documentSynopsis: deterministic.documentSynopsis,
    dataIdentification: deterministic.dataIdentification,
    lexicalAnalysis: deterministic.lexicalAnalysis,
    semanticAnalysis: {
      ...deterministic.semanticAnalysis,
      score: semanticScore,
      aiSummary: ai?.summary ?? null,
      achievements: ai?.achievements ?? [],
      softSkills: ai?.softSkills ?? [],
      hardSkills: ai?.hardSkills ?? [],
      findings: ai?.findings ?? [],
      needsReview: ai?.needsReview ?? true
    },
    recommendations: [...deterministic.recommendations, ...(ai?.findings ?? [])].slice(0, 30),
    aiMetadata: {
      provider,
      aiAvailable: Boolean(ai),
      aiErrorCode: aiErrorCode ?? null,
      scoringMode: ai ? "deterministic-plus-ai" : "deterministic-fallback",
      deterministicScore
    }
  };
}
