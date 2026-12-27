import { Prisma } from "@prisma/client";
import { prisma } from "../../db";
import { env } from "../../config/env";
import { aiProvider } from "../../services/ai";
import { withAiFallback } from "../../services/ai/fallback";
import { MockResumeAiProvider } from "../../services/ai/mockProvider";
import { buildMatchProof } from "../../services/analysis/proof";
import { runDeterministicScoring } from "../../services/analysis/scoring";
import { AppError } from "../../utils/errors";

// Builds a report from dawn's rule-based signals alone; used when no AI provider is available.
const ruleBasedProvider = new MockResumeAiProvider();

export async function processAnalysis(analysisId: string) {
  try {
    const claim = await prisma.analysis.updateMany({
      where: { id: analysisId, status: "QUEUED" },
      data: { status: "PROCESSING", startedAt: new Date(), errorCode: null }
    });
    if (claim.count !== 1) return;

    const jobClaim = await prisma.analysisJob.updateMany({
      where: { analysisId, status: "QUEUED" },
      data: { status: "PROCESSING", attempts: { increment: 1 }, lockedAt: new Date() }
    });
    if (jobClaim.count !== 1) return;

    const analysis = await prisma.analysis.findUnique({
      where: { id: analysisId },
      include: { resumeVersion: true, jobDescription: true, job: true }
    });
    if (!analysis || analysis.status !== "PROCESSING") return;

    // Score the job text as the user pasted it. normalizedText has its line breaks collapsed, which
    // hides headings such as "Requirements" or "Benefits" that scoring relies on.
    const jobDescriptionText = analysis.jobDescription.sourceText.trim() || analysis.jobDescription.normalizedText;
    const deterministic = runDeterministicScoring(analysis.resumeVersion.plainText, jobDescriptionText);
    const analysisInput = {
      resumeText: analysis.resumeVersion.plainText,
      jobDescriptionText,
      deterministicSignals: {
        matchedKeywords: deterministic.matchedKeywords,
        missingKeywords: deterministic.missingKeywords,
        requiredMissingKeywords: deterministic.requiredMissingKeywords,
        sectionChecks: deterministic.sectionChecks,
        deterministicScore: deterministic.overallScore,
        deterministicBreakdown: deterministic.breakdown
      }
    };
    // When the AI provider fails, finish the check with dawn's rule-based results instead of failing it.
    // The rule-based provider repeats the deterministic score, so the blend below leaves it unchanged.
    const response = await withAiFallback(
      "ats-analysis",
      analysisId,
      () => aiProvider.analyzeResume(analysisInput),
      () => ruleBasedProvider.analyzeResume(analysisInput)
    );
    const ai = response.result;
    const blend = (deterministicValue: number, aiValue: number) => Math.round(deterministicValue * 0.4 + aiValue * 0.6);

    const overallScore = Math.max(0, Math.min(100, blend(deterministic.overallScore, ai.score)));
    const mergedBreakdown = {
      keywordAlignment: blend(deterministic.breakdown.keywordAlignment, ai.breakdown.keywordAlignment),
      skillsEvidence: blend(deterministic.breakdown.skillsEvidence, ai.breakdown.skillsEvidence),
      achievementsClarity: blend(deterministic.breakdown.achievementsClarity, ai.breakdown.achievementsClarity),
      structureReadability: blend(deterministic.breakdown.structureReadability, ai.breakdown.structureReadability),
      jobCoverage: blend(deterministic.breakdown.jobCoverage, ai.breakdown.jobCoverage)
    };

    await prisma.$transaction([
      prisma.analysis.updateMany({
        where: { id: analysisId, status: "PROCESSING" },
        data: {
          status: "COMPLETED",
          overallScore,
          scoreBreakdownJson: mergedBreakdown as Prisma.InputJsonValue,
          matchedKeywordsJson: ai.matchedKeywords as Prisma.InputJsonValue,
          missingKeywordsJson: ai.missingKeywords as Prisma.InputJsonValue,
          recommendationsJson: ai.recommendations as Prisma.InputJsonValue,
          proofJson: buildMatchProof(analysis.resumeVersion.plainText, jobDescriptionText) as Prisma.InputJsonValue,
          scoringVersion: deterministic.scoringVersion,
          aiMetadataJson: {
            provider: env.AI_PROVIDER,
            scoringMode: response.source === "provider" ? "deterministic-plus-ai" : "deterministic",
            aiSource: response.source,
            ...(response.notice ? { aiFallbackReason: response.notice } : {}),
            deterministicScore: deterministic.overallScore,
            deterministicBreakdown: deterministic.breakdown,
            keywordImportance: deterministic.keywords.slice(0, 60).map(({ term, importance, matched, isSkill }) => ({ term, importance, matched, isSkill })),
            achievementSignals: deterministic.achievementSignals
          } as Prisma.InputJsonValue,
          completedAt: new Date()
        }
      }),
      prisma.analysisJob.updateMany({
        where: { analysisId, status: "PROCESSING" },
        data: { status: "COMPLETED", completedAt: new Date(), lockedAt: null }
      })
    ]);
  } catch (error) {
    const code = error instanceof AppError ? error.code : "ANALYSIS_FAILED";
    try {
      await prisma.$transaction([
        prisma.analysis.updateMany({
          where: { id: analysisId, status: { in: ["QUEUED", "PROCESSING"] } },
          data: { status: "FAILED", errorCode: code }
        }),
        prisma.analysisJob.updateMany({
          where: { analysisId, status: { in: ["QUEUED", "PROCESSING"] } },
          data: { status: "FAILED", lastError: code, lockedAt: null }
        })
      ]);
    } catch (markFailedError) {
      console.error("Failed to mark analysis as failed", { analysisId, error: markFailedError });
    }
  }
}

