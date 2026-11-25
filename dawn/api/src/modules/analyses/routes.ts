import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../db";
import { authenticate } from "../../middleware/auth";
import { processAnalysis } from "./service";
import { SCORING_VERSION } from "../../services/analysis/scoring";
import { AppError, asyncHandler } from "../../utils/errors";
import { assertAiDailyQuota, MAX_AI_WORK_ATTEMPTS, recordAiUsage, reserveAiWork } from "../aiWork/limits";

const router = Router();
router.use(authenticate);

const createAnalysisSchema = z.object({
  resumeId: z.string().min(1),
  jobDescriptionId: z.string().min(1),
  resumeVersionId: z.string().min(1).optional()
});

async function getOwnedAnalysis(userId: string, analysisId: string) {
  const analysis = await prisma.analysis.findFirst({
    where: { id: analysisId, userId },
    include: { resume: true, jobDescription: true, resumeVersion: true }
  });
  if (!analysis) throw new AppError(404, "ANALYSIS_NOT_FOUND", "The analysis was not found.");
  return analysis;
}

router.post("/", asyncHandler(async (req, res) => {
  const input = createAnalysisSchema.parse(req.body);
  await assertAiDailyQuota(req.userId!);
  const [resume, job] = await Promise.all([
    prisma.resume.findFirst({ where: { id: input.resumeId, userId: req.userId!, sourceType: "IMPORTED", archivedAt: null } }),
    prisma.jobDescription.findFirst({ where: { id: input.jobDescriptionId, userId: req.userId!, archivedAt: null } })
  ]);
  if (!resume) throw new AppError(404, "RESUME_NOT_FOUND", "The resume was not found.");
  if (!job) throw new AppError(404, "JOB_NOT_FOUND", "The job description was not found.");

  const version = input.resumeVersionId
    ? await prisma.resumeVersion.findFirst({ where: { id: input.resumeVersionId, resumeId: resume.id } })
    : await prisma.resumeVersion.findFirst({ where: { resumeId: resume.id }, orderBy: { versionNumber: "desc" } });
  if (!version) throw new AppError(400, "RESUME_VERSION_NOT_FOUND", "The resume has no analyzable version.");

  const reservation = reserveAiWork();
  try {
    const analysis = await prisma.analysis.create({
      data: {
        userId: req.userId!,
        resumeId: resume.id,
        resumeVersionId: version.id,
        jobDescriptionId: job.id,
        scoringVersion: SCORING_VERSION,
        job: { create: {} }
      }
    });

    reservation.start(() => processAnalysis(analysis.id));
    res.status(202).json({ analysis });
  } catch (error) {
    reservation.cancel();
    throw error;
  }
}));

router.get("/", asyncHandler(async (req, res) => {
  const analyses = await prisma.analysis.findMany({
    where: { userId: req.userId! },
    orderBy: { createdAt: "desc" },
    take: 50
  });
  res.json({ data: analyses });
}));

router.get("/:analysisId", asyncHandler(async (req, res) => {
  const analysis = await getOwnedAnalysis(req.userId!, String(req.params.analysisId));
  res.json({ analysis });
}));

router.get("/:analysisId/status", asyncHandler(async (req, res) => {
  const analysis = await getOwnedAnalysis(req.userId!, String(req.params.analysisId));
  res.json({
    id: analysis.id,
    status: analysis.status,
    overallScore: analysis.overallScore,
    errorCode: analysis.errorCode,
    completedAt: analysis.completedAt
  });
}));

router.post("/:analysisId/retry", asyncHandler(async (req, res) => {
  const analysis = await getOwnedAnalysis(req.userId!, String(req.params.analysisId));
  if (analysis.status !== "FAILED") {
    throw new AppError(409, "ANALYSIS_NOT_RETRYABLE", "Only failed analyses can be retried.");
  }
  await assertAiDailyQuota(req.userId!);
  const reservation = reserveAiWork();
  try {
    await prisma.$transaction(async (tx) => {
      const analysisRetry = await tx.analysis.updateMany({
        where: { id: analysis.id, status: "FAILED" },
        data: { status: "QUEUED", errorCode: null }
      });
      if (analysisRetry.count !== 1) {
        throw new AppError(409, "ANALYSIS_NOT_RETRYABLE", "Only failed analyses can be retried.");
      }

      const jobRetry = await tx.analysisJob.updateMany({
        where: { analysisId: analysis.id, status: "FAILED", attempts: { lt: MAX_AI_WORK_ATTEMPTS } },
        data: { status: "QUEUED", lastError: null, availableAt: new Date(), lockedAt: null }
      });
      if (jobRetry.count !== 1) {
        throw new AppError(409, "ANALYSIS_NOT_RETRYABLE", "This analysis can no longer be retried. Start a new analysis instead.");
      }

      await recordAiUsage(req.userId!, { operation: "analysis.retry", entityType: "Analysis", entityId: analysis.id }, tx);
    });
    reservation.start(() => processAnalysis(analysis.id));
    res.status(202).json({ analysisId: analysis.id, status: "QUEUED" });
  } catch (error) {
    reservation.cancel();
    throw error;
  }
}));

router.post("/:analysisId/cancel", asyncHandler(async (req, res) => {
  const analysis = await getOwnedAnalysis(req.userId!, String(req.params.analysisId));
  if (analysis.status !== "QUEUED") {
    throw new AppError(409, "ANALYSIS_NOT_CANCELLABLE", "Only queued analyses can be cancelled.");
  }
  await prisma.$transaction(async (tx) => {
    const cancelled = await tx.analysis.updateMany({
      where: { id: analysis.id, status: "QUEUED" },
      data: { status: "CANCELLED" }
    });
    if (cancelled.count !== 1) {
      throw new AppError(409, "ANALYSIS_NOT_CANCELLABLE", "Only queued analyses can be cancelled.");
    }

    const jobCancelled = await tx.analysisJob.updateMany({
      where: { analysisId: analysis.id, status: "QUEUED" },
      data: { status: "CANCELLED" }
    });
    if (jobCancelled.count !== 1) {
      throw new AppError(409, "ANALYSIS_NOT_CANCELLABLE", "Only queued analyses can be cancelled.");
    }
  });
  res.json({ analysisId: analysis.id, status: "CANCELLED" });
}));

export { router as analysisRouter };
