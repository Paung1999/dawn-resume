import { Prisma } from "@prisma/client";
import { prisma } from "../../db";
import { env } from "../../config/env";
import { aiProvider } from "../../services/ai";
import { runResumeCheckerScoring, gradeForScore } from "../../services/resumeChecker/scoring";
import { AppError } from "../../utils/errors";

export async function processResumeCheck(resumeCheckId: string) {
  const check = await prisma.resumeCheck.findUnique({
    where: { id: resumeCheckId },
    include: {
      resumeVersion: true,
      resume: {
        include: {
          files: { orderBy: { createdAt: "desc" }, take: 1 }
        }
      },
      job: true
    }
  });
  if (!check) return;

  await prisma.resumeCheck.update({
    where: { id: resumeCheckId },
    data: { status: "PROCESSING", startedAt: new Date(), errorCode: null }
  });
  await prisma.resumeCheckJob.update({
    where: { resumeCheckId },
    data: { status: "PROCESSING", attempts: { increment: 1 }, lockedAt: new Date() }
  });

  try {
    const file = check.resume.files[0];
    const deterministic = runResumeCheckerScoring(check.resumeVersion.plainText, {
      sourceType: check.resume.sourceType,
      format: file?.format,
      sizeBytes: file?.sizeBytes,
      pageCount: file?.pageCount,
      warnings: Array.isArray(file?.extractionWarningsJson)
        ? file.extractionWarningsJson.filter((item): item is string => typeof item === "string")
        : []
    });

    let ai: Awaited<ReturnType<typeof aiProvider.analyzeResumeHealth>> | undefined;
    let aiErrorCode: string | undefined;
    try {
      ai = await aiProvider.analyzeResumeHealth({
        resumeText: check.resumeVersion.plainText,
        deterministicSignals: {
          documentSynopsis: deterministic.documentSynopsis.metrics,
          dataIdentification: deterministic.dataIdentification.metrics,
          lexicalAnalysis: deterministic.lexicalAnalysis.metrics,
          semanticAnalysis: deterministic.semanticAnalysis.metrics
        }
      });
    } catch (error) {
      aiErrorCode = error instanceof AppError ? error.code : "AI_UNAVAILABLE";
    }

    const semanticScore = ai
      ? Math.round(deterministic.semanticAnalysis.score * 0.35 + ai.score * 0.65)
      : deterministic.semanticAnalysis.score;
    const overallScore = Math.max(0, Math.min(100, Math.round(
      deterministic.documentSynopsis.score * 0.2 +
      deterministic.dataIdentification.score * 0.25 +
      deterministic.lexicalAnalysis.score * 0.25 +
      semanticScore * 0.3
    )));
    const semanticAnalysis = {
      ...deterministic.semanticAnalysis,
      score: semanticScore,
      aiSummary: ai?.summary ?? null,
      achievements: ai?.achievements ?? [],
      softSkills: ai?.softSkills ?? [],
      hardSkills: ai?.hardSkills ?? [],
      findings: ai?.findings ?? [],
      needsReview: ai?.needsReview ?? true
    };
    const recommendations = [
      ...deterministic.recommendations,
      ...(ai?.findings ?? [])
    ].slice(0, 30);

    await prisma.$transaction([
      prisma.resumeCheck.update({
        where: { id: resumeCheckId },
        data: {
          status: "COMPLETED",
          overallScore,
          grade: gradeForScore(overallScore),
          documentSynopsisJson: deterministic.documentSynopsis as Prisma.InputJsonValue,
          dataIdentificationJson: deterministic.dataIdentification as Prisma.InputJsonValue,
          lexicalAnalysisJson: deterministic.lexicalAnalysis as Prisma.InputJsonValue,
          semanticAnalysisJson: semanticAnalysis as Prisma.InputJsonValue,
          recommendationsJson: recommendations as Prisma.InputJsonValue,
          aiMetadataJson: {
            provider: env.AI_PROVIDER,
            aiAvailable: Boolean(ai),
            aiErrorCode: aiErrorCode ?? null,
            scoringMode: ai ? "deterministic-plus-ai" : "deterministic-fallback",
            deterministicScore: Math.round(
              deterministic.documentSynopsis.score * 0.2 +
              deterministic.dataIdentification.score * 0.25 +
              deterministic.lexicalAnalysis.score * 0.25 +
              deterministic.semanticAnalysis.score * 0.3
            )
          } as Prisma.InputJsonValue,
          completedAt: new Date()
        }
      }),
      prisma.resumeCheckJob.update({
        where: { resumeCheckId },
        data: { status: "COMPLETED", completedAt: new Date(), lockedAt: null }
      })
    ]);
  } catch (error) {
    const code = error instanceof AppError ? error.code : "RESUME_CHECK_FAILED";
    await prisma.$transaction([
      prisma.resumeCheck.update({
        where: { id: resumeCheckId },
        data: { status: "FAILED", errorCode: code }
      }),
      prisma.resumeCheckJob.update({
        where: { resumeCheckId },
        data: { status: "FAILED", lastError: code, lockedAt: null }
      })
    ]);
  }
}
