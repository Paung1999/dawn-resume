import { Prisma } from "@prisma/client";
import { prisma } from "../../db";
import { env } from "../../config/env";
import { aiProvider } from "../../services/ai";
import { runDeterministicScoring } from "../../services/analysis/scoring";
import { AppError } from "../../utils/errors";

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

    const deterministic = runDeterministicScoring(
      analysis.resumeVersion.plainText,
      analysis.jobDescription.normalizedText
    );
    const ai = await aiProvider.analyzeResume({
      resumeText: analysis.resumeVersion.plainText,
      jobDescriptionText: analysis.jobDescription.normalizedText,
      deterministicSignals: {
        matchedKeywords: deterministic.matchedKeywords,
        missingKeywords: deterministic.missingKeywords,
        sectionChecks: deterministic.sectionChecks
      }
    });

    const overallScore = Math.max(0, Math.min(100, Math.round(
      deterministic.overallScore * 0.4 + ai.score * 0.6
    )));
    const mergedBreakdown = {
      keywordAlignment: Math.round(deterministic.breakdown.keywordAlignment * 0.4 + ai.breakdown.keywordAlignment * 0.6),
      skillsEvidence: Math.round(deterministic.breakdown.skillsEvidence * 0.4 + ai.breakdown.skillsEvidence * 0.6),
      achievementsClarity: ai.breakdown.achievementsClarity,
      structureReadability: Math.round(deterministic.breakdown.structureReadability * 0.4 + ai.breakdown.structureReadability * 0.6),
      jobCoverage: Math.round(deterministic.breakdown.jobCoverage * 0.4 + ai.breakdown.jobCoverage * 0.6)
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
          aiMetadataJson: {
            provider: env.AI_PROVIDER,
            scoringMode: "deterministic-plus-ai",
            deterministicScore: deterministic.overallScore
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

