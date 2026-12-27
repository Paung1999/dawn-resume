import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../db";
import { authenticate } from "../../middleware/auth";
import { AppError, asyncHandler } from "../../utils/errors";
import { linesWithoutResult } from "../../services/resumeChecker/results";
import { processResumeCheck } from "./service";
import { snapshotVersion } from "../resumeBuilder/versions";
import { assertAiDailyQuota, MAX_AI_WORK_ATTEMPTS, recordAiUsage, reserveAiWork } from "../aiWork/limits";

const router = Router();
router.use(authenticate);

const createResumeCheckSchema = z.object({
  resumeId: z.string().min(1),
  resumeVersionId: z.string().min(1).optional()
});

async function getOwnedResumeCheck(userId: string, resumeCheckId: string) {
  const resumeCheck = await prisma.resumeCheck.findFirst({
    where: { id: resumeCheckId, userId },
    include: {
      resume: { select: { id: true, name: true, sourceType: true } },
      resumeVersion: { select: { id: true, versionNumber: true, createdAt: true, plainText: true } },
      job: true
    }
  });
  if (!resumeCheck) throw new AppError(404, "RESUME_CHECK_NOT_FOUND", "The resume check was not found.");
  return resumeCheck;
}

router.post("/", asyncHandler(async (req, res) => {
  const input = createResumeCheckSchema.parse(req.body);
  await assertAiDailyQuota(req.userId!);
  const resume = await prisma.resume.findFirst({
    where: { id: input.resumeId, userId: req.userId!, archivedAt: null }
  });
  if (!resume) throw new AppError(404, "RESUME_NOT_FOUND", "The resume was not found.");
  if (resume.sourceType === "BUILDER" && !resume.plainText.trim()) {
    throw new AppError(400, "RESUME_EMPTY", "Add some content to this resume before checking it.");
  }

  const version = input.resumeVersionId
    ? await prisma.resumeVersion.findFirst({ where: { id: input.resumeVersionId, resumeId: resume.id } })
    : await snapshotVersion(resume, "Checked without a job", req.userId!);
  if (!version) throw new AppError(400, "RESUME_VERSION_NOT_FOUND", "The resume has no analyzable version.");

  const reservation = reserveAiWork();
  try {
    const resumeCheck = await prisma.resumeCheck.create({
      data: {
        userId: req.userId!,
        resumeId: resume.id,
        resumeVersionId: version.id,
        job: { create: {} }
      }
    });

    reservation.start(() => processResumeCheck(resumeCheck.id));
    res.status(202).json({ resumeCheck });
  } catch (error) {
    reservation.cancel();
    throw error;
  }
}));

router.get("/", asyncHandler(async (req, res) => {
  const resumeChecks = await prisma.resumeCheck.findMany({
    where: { userId: req.userId! },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      resume: { select: { id: true, name: true, sourceType: true } },
      resumeVersion: { select: { id: true, versionNumber: true, createdAt: true } }
    }
  });
  res.json({ data: resumeChecks });
}));

router.get("/:resumeCheckId", asyncHandler(async (req, res) => {
  const resumeCheck = await getOwnedResumeCheck(req.userId!, String(req.params.resumeCheckId));
  // Worked out here, not saved, so checks made before the report showed them have them too.
  res.json({ resumeCheck: { ...resumeCheck, linesWithoutResult: resumeCheck.status === "COMPLETED" ? linesWithoutResult(resumeCheck.resumeVersion.plainText) : [] } });
}));

router.get("/:resumeCheckId/status", asyncHandler(async (req, res) => {
  const resumeCheck = await getOwnedResumeCheck(req.userId!, String(req.params.resumeCheckId));
  res.json({
    id: resumeCheck.id,
    status: resumeCheck.status,
    overallScore: resumeCheck.overallScore,
    grade: resumeCheck.grade,
    errorCode: resumeCheck.errorCode,
    completedAt: resumeCheck.completedAt
  });
}));

router.post("/:resumeCheckId/retry", asyncHandler(async (req, res) => {
  const resumeCheck = await getOwnedResumeCheck(req.userId!, String(req.params.resumeCheckId));
  if (resumeCheck.status !== "FAILED") {
    throw new AppError(409, "RESUME_CHECK_NOT_RETRYABLE", "Only failed resume checks can be retried.");
  }
  await assertAiDailyQuota(req.userId!);
  const reservation = reserveAiWork();
  try {
    await prisma.$transaction(async (tx) => {
      const checkRetry = await tx.resumeCheck.updateMany({
        where: { id: resumeCheck.id, status: "FAILED" },
        data: { status: "QUEUED", errorCode: null }
      });
      if (checkRetry.count !== 1) {
        throw new AppError(409, "RESUME_CHECK_NOT_RETRYABLE", "Only failed resume checks can be retried.");
      }

      const jobRetry = await tx.resumeCheckJob.updateMany({
        where: { resumeCheckId: resumeCheck.id, status: "FAILED", attempts: { lt: MAX_AI_WORK_ATTEMPTS } },
        data: { status: "QUEUED", lastError: null, availableAt: new Date(), lockedAt: null }
      });
      if (jobRetry.count !== 1) {
        throw new AppError(409, "RESUME_CHECK_NOT_RETRYABLE", "This resume check can no longer be retried. Start a new check instead.");
      }

      await recordAiUsage(req.userId!, { operation: "resume-check.retry", entityType: "ResumeCheck", entityId: resumeCheck.id }, tx);
    });
    reservation.start(() => processResumeCheck(resumeCheck.id));
    res.status(202).json({ resumeCheckId: resumeCheck.id, status: "QUEUED" });
  } catch (error) {
    reservation.cancel();
    throw error;
  }
}));

router.post("/:resumeCheckId/cancel", asyncHandler(async (req, res) => {
  const resumeCheck = await getOwnedResumeCheck(req.userId!, String(req.params.resumeCheckId));
  if (resumeCheck.status !== "QUEUED") {
    throw new AppError(409, "RESUME_CHECK_NOT_CANCELLABLE", "Only queued resume checks can be cancelled.");
  }
  await prisma.$transaction(async (tx) => {
    const cancelled = await tx.resumeCheck.updateMany({
      where: { id: resumeCheck.id, status: "QUEUED" },
      data: { status: "CANCELLED" }
    });
    if (cancelled.count !== 1) {
      throw new AppError(409, "RESUME_CHECK_NOT_CANCELLABLE", "Only queued resume checks can be cancelled.");
    }

    const jobCancelled = await tx.resumeCheckJob.updateMany({
      where: { resumeCheckId: resumeCheck.id, status: "QUEUED" },
      data: { status: "CANCELLED" }
    });
    if (jobCancelled.count !== 1) {
      throw new AppError(409, "RESUME_CHECK_NOT_CANCELLABLE", "Only queued resume checks can be cancelled.");
    }
  });
  res.json({ resumeCheckId: resumeCheck.id, status: "CANCELLED" });
}));

export { router as resumeCheckRouter };
