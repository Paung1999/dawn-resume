import { Prisma } from "@prisma/client";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { prisma } from "../../db";
import { authenticate } from "../../middleware/auth";
import { processAnalysis } from "./service";
import { SCORING_VERSION } from "../../services/analysis/scoring";
import { AppError, asyncHandler } from "../../utils/errors";
import { assertAiDailyQuota, MAX_AI_WORK_ATTEMPTS, recordAiUsage, reserveAiWork, runMeteredAiCall } from "../aiWork/limits";
import { aiProvider } from "../../services/ai";
import { withAiFallback } from "../../services/ai/fallback";
import { normalizeResumeContent, normalizeResumeLayout } from "../resumeBuilder/schema";
import { aiKeywordsFor, bulletsFor, groundBulletSuggestions, missingKeywordsFor, type BulletSuggestion } from "../tailor/suggestions";

const router = Router();
router.use(authenticate);

const TAILOR_SUGGESTIONS_PER_USER_PER_HOUR = 20;

const tailorSuggestionsUserRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: TAILOR_SUGGESTIONS_PER_USER_PER_HOUR,
  keyGenerator: (req) => `user:${req.userId}`,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => next(new AppError(429, "TAILOR_RATE_LIMITED", "Too many tailoring requests. Please try again later."))
});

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

type CheckedResume = {
  id: string;
  sourceType: "BUILDER" | "IMPORTED";
  contentJson: Prisma.JsonValue;
  layoutJson: Prisma.JsonValue | null;
  plainText: string;
};

/**
 * Returns the resume version a check should use. Uploads are checked as uploaded. A Builder resume is
 * a draft that keeps changing, so when its text differs from the latest saved version dawn saves a new
 * version first; every check is then tied to the exact text that was scored.
 */
export async function versionToCheck(resume: CheckedResume, jobTitle: string, userId: string) {
  const latest = await prisma.resumeVersion.findFirst({ where: { resumeId: resume.id }, orderBy: { versionNumber: "desc" } });
  if (resume.sourceType !== "BUILDER" || (latest && latest.plainText === resume.plainText)) return latest;

  try {
    return await prisma.$transaction(async (tx) => {
      const newest = await tx.resumeVersion.findFirst({
        where: { resumeId: resume.id },
        orderBy: { versionNumber: "desc" },
        select: { versionNumber: true }
      });
      return tx.resumeVersion.create({
        data: {
          resumeId: resume.id,
          versionNumber: (newest?.versionNumber ?? 0) + 1,
          label: `Checked against ${jobTitle}`.slice(0, 120),
          contentJson: resume.contentJson as Prisma.InputJsonValue,
          layoutJson: (resume.layoutJson ?? Prisma.JsonNull) as Prisma.InputJsonValue,
          plainText: resume.plainText,
          createdBy: userId
        }
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError(409, "RESUME_VERSION_CONFLICT", "The resume changed while it was being checked. Try again.");
    }
    throw error;
  }
}

router.post("/", asyncHandler(async (req, res) => {
  const input = createAnalysisSchema.parse(req.body);
  await assertAiDailyQuota(req.userId!);
  const [resume, job] = await Promise.all([
    prisma.resume.findFirst({ where: { id: input.resumeId, userId: req.userId!, archivedAt: null } }),
    prisma.jobDescription.findFirst({ where: { id: input.jobDescriptionId, userId: req.userId!, archivedAt: null } })
  ]);
  if (!resume) throw new AppError(404, "RESUME_NOT_FOUND", "The resume was not found.");
  if (!job) throw new AppError(404, "JOB_NOT_FOUND", "The job description was not found.");
  if (resume.sourceType === "BUILDER" && !resume.plainText.trim()) {
    throw new AppError(400, "RESUME_EMPTY", "Add some content to this resume before checking it against a job.");
  }

  const version = input.resumeVersionId
    ? await prisma.resumeVersion.findFirst({ where: { id: input.resumeVersionId, resumeId: resume.id } })
    : await versionToCheck(resume, job.title, req.userId!);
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

const listAnalysesQuerySchema = z.object({
  jobDescriptionId: z.string().min(1).max(80).optional(),
  resumeId: z.string().min(1).max(80).optional()
});

router.get("/", asyncHandler(async (req, res) => {
  const query = listAnalysesQuerySchema.parse(req.query);
  const analyses = await prisma.analysis.findMany({
    where: {
      userId: req.userId!,
      ...(query.jobDescriptionId ? { jobDescriptionId: query.jobDescriptionId } : {}),
      ...(query.resumeId ? { resumeId: query.resumeId } : {})
    },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      resume: { select: { name: true, sourceType: true } },
      resumeVersion: { select: { versionNumber: true, label: true } },
      jobDescription: { select: { title: true, company: true } }
    }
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

// Suggestions for a tailored copy of a checked Builder resume. Nothing is saved here; the copy is
// created afterwards with POST /v1/resumes and tailoredFromAnalysisId.
router.post("/:analysisId/tailor/suggestions", tailorSuggestionsUserRateLimit, asyncHandler(async (req, res) => {
  const analysis = await getOwnedAnalysis(req.userId!, String(req.params.analysisId));
  if (analysis.resume.sourceType !== "BUILDER") {
    throw new AppError(404, "TAILOR_SOURCE_NOT_FOUND", "Only checks of Builder resumes can be tailored. Edit the upload in the Builder first.");
  }
  if (analysis.status !== "COMPLETED") {
    throw new AppError(409, "ANALYSIS_NOT_COMPLETED", "Wait for the check to finish before tailoring.");
  }

  const content = normalizeResumeContent(analysis.resumeVersion.contentJson);
  const layout = normalizeResumeLayout(analysis.resumeVersion.layoutJson ?? {});
  const keywords = missingKeywordsFor(analysis, content);
  const bullets = bulletsFor(content);
  const aiKeywords = aiKeywordsFor(keywords);

  const response = keywords.length && bullets.length
    ? await withAiFallback<BulletSuggestion[]>(
        "builder-tailor",
        req.id,
        async () => groundBulletSuggestions(
          await runMeteredAiCall(
            req.userId!,
            { operation: "builder.tailor", entityType: "Analysis", entityId: analysis.id },
            () => aiProvider.suggestKeywordBullets({
              jobTitle: analysis.jobDescription.title,
              keywords: aiKeywords,
              bullets: bullets.map(({ ref, text }) => ({ ref, text }))
            })
          ),
          aiKeywords,
          bullets
        ),
        async () => []
      )
    : { result: [] as BulletSuggestion[], source: "deterministic" as const };

  res.json({
    base: {
      analysisId: analysis.id,
      resumeId: analysis.resumeId,
      resumeName: analysis.resume.name,
      versionNumber: analysis.resumeVersion.versionNumber,
      checkedAt: analysis.completedAt ?? analysis.createdAt,
      jobDescriptionId: analysis.jobDescriptionId,
      jobTitle: analysis.jobDescription.title,
      company: analysis.jobDescription.company,
      content,
      layout
    },
    keywords,
    skillGroups: content.skills.map((group) => ({ id: group.id, category: group.category })),
    bulletSuggestions: response.result,
    source: response.source,
    ...("notice" in response && response.notice ? { notice: `${response.notice} You can still add skills you have.` } : {})
  });
}));

export { router as analysisRouter };
