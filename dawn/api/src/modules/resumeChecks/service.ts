import { Prisma } from "@prisma/client";
import { prisma } from "../../db";
import { env } from "../../config/env";
import { aiProvider } from "../../services/ai";
import { runResumeCheckerScoring } from "../../services/resumeChecker/scoring";
import { combineResumeHealthScoring } from "../../services/resumeChecker/analysis";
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

    const analysis = combineResumeHealthScoring(deterministic, ai, env.AI_PROVIDER, aiErrorCode);

    await prisma.$transaction([
      prisma.resumeCheck.update({
        where: { id: resumeCheckId },
        data: {
          status: "COMPLETED",
          overallScore: analysis.overallScore,
          grade: analysis.grade,
          documentSynopsisJson: analysis.documentSynopsis as Prisma.InputJsonValue,
          dataIdentificationJson: analysis.dataIdentification as Prisma.InputJsonValue,
          lexicalAnalysisJson: analysis.lexicalAnalysis as Prisma.InputJsonValue,
          semanticAnalysisJson: analysis.semanticAnalysis as Prisma.InputJsonValue,
          recommendationsJson: analysis.recommendations as Prisma.InputJsonValue,
          aiMetadataJson: analysis.aiMetadata as Prisma.InputJsonValue,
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
