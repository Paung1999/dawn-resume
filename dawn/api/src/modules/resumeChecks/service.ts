import { Prisma } from "@prisma/client";
import { prisma } from "../../db";
import { env } from "../../config/env";
import { aiProvider } from "../../services/ai";
import { runResumeCheckerScoring } from "../../services/resumeChecker/scoring";
import { combineResumeHealthScoring } from "../../services/resumeChecker/analysis";
import { AppError } from "../../utils/errors";

export async function processResumeCheck(resumeCheckId: string) {
  try {
    const claim = await prisma.resumeCheck.updateMany({
      where: { id: resumeCheckId, status: "QUEUED" },
      data: { status: "PROCESSING", startedAt: new Date(), errorCode: null }
    });
    if (claim.count !== 1) return;

    const jobClaim = await prisma.resumeCheckJob.updateMany({
      where: { resumeCheckId, status: "QUEUED" },
      data: { status: "PROCESSING", attempts: { increment: 1 }, lockedAt: new Date() }
    });
    if (jobClaim.count !== 1) return;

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
    if (!check || check.status !== "PROCESSING") return;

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
      prisma.resumeCheck.updateMany({
        where: { id: resumeCheckId, status: "PROCESSING" },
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
      prisma.resumeCheckJob.updateMany({
        where: { resumeCheckId, status: "PROCESSING" },
        data: { status: "COMPLETED", completedAt: new Date(), lockedAt: null }
      })
    ]);
  } catch (error) {
    const code = error instanceof AppError ? error.code : "RESUME_CHECK_FAILED";
    try {
      await prisma.$transaction([
        prisma.resumeCheck.updateMany({
          where: { id: resumeCheckId, status: { in: ["QUEUED", "PROCESSING"] } },
          data: { status: "FAILED", errorCode: code }
        }),
        prisma.resumeCheckJob.updateMany({
          where: { resumeCheckId, status: { in: ["QUEUED", "PROCESSING"] } },
          data: { status: "FAILED", lastError: code, lockedAt: null }
        })
      ]);
    } catch (markFailedError) {
      console.error("Failed to mark resume check as failed", { resumeCheckId, error: markFailedError });
    }
  }
}
