import { Router } from "express";
import { z } from "zod";
import { ApplicationStatus, Prisma } from "@prisma/client";
import { prisma } from "../../db";
import { snapshotVersion } from "../resumeBuilder/versions";
import { authenticate } from "../../middleware/auth";
import { aiProvider } from "../../services/ai";
import { AppError, asyncHandler } from "../../utils/errors";
import { runMeteredAiCall } from "../aiWork/limits";

const router = Router();
router.use(authenticate);

const jobInputSchema = z.object({
  title: z.string().trim().min(1).max(160),
  company: z.string().trim().max(160).optional(),
  sourceText: z.string().trim().min(30).max(100000)
});
const jobPatchSchema = jobInputSchema.partial().refine(
  (input) => Object.keys(input).length > 0,
  "Provide at least one job change."
);

async function getOwnedJob(userId: string, jobId: string) {
  const job = await prisma.jobDescription.findFirst({ where: { id: jobId, userId } });
  if (!job) throw new AppError(404, "JOB_NOT_FOUND", "The job description was not found.");
  return job;
}

// Application details shown with every job.
const applicationInclude = {
  sentResume: { select: { id: true, name: true, sourceType: true } },
  sentResumeVersion: { select: { versionNumber: true, label: true } },
  coverLetter: { select: { id: true, updatedAt: true } }
} satisfies Prisma.JobDescriptionInclude;

/** The highest-scoring finished check for each job, so the list can show and link the best match. */
async function bestChecksFor(userId: string, jobIds: string[]) {
  if (!jobIds.length) return new Map<string, { analysisId: string; score: number }>();
  const checks = await prisma.analysis.findMany({
    where: { userId, jobDescriptionId: { in: jobIds }, status: "COMPLETED", overallScore: { not: null } },
    orderBy: [{ overallScore: "desc" }, { createdAt: "desc" }],
    distinct: ["jobDescriptionId"],
    select: { id: true, jobDescriptionId: true, overallScore: true }
  });
  return new Map(checks.map((check) => [check.jobDescriptionId, { analysisId: check.id, score: check.overallScore! }]));
}

router.get("/", asyncHandler(async (req, res) => {
  const jobs = await prisma.jobDescription.findMany({
    where: { userId: req.userId!, archivedAt: null },
    orderBy: { updatedAt: "desc" },
    include: applicationInclude
  });
  const best = await bestChecksFor(req.userId!, jobs.map((job) => job.id));
  res.json({ data: jobs.map((job) => ({ ...job, bestCheck: best.get(job.id) ?? null })) });
}));

/** A calendar date ("2026-12-10"), stored as midnight UTC. Rejects impossible dates like 2026-02-31. */
const dateOnly = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-12-10.")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
  }, "Use a real date.")
  .transform((value) => new Date(`${value}T00:00:00.000Z`));

const applicationPatchSchema = z.object({
  status: z.nativeEnum(ApplicationStatus).optional(),
  appliedAt: dateOnly.nullable().optional(),
  followUpAt: dateOnly.nullable().optional(),
  notes: z.string().max(5000).nullable().optional().transform((value) => value === undefined ? undefined : value?.trim() || null),
  sentResumeId: z.string().trim().min(1).max(80).nullable().optional()
}).strict().refine((input) => Object.values(input).some((value) => value !== undefined), "Provide at least one change.");

function todayUtc() {
  return new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
}

// Updates a job's application: stage, dates, notes, and the resume that was sent.
router.patch("/:jobId/application", asyncHandler(async (req, res) => {
  const input = applicationPatchSchema.parse(req.body);
  const userId = req.userId!;
  const job = await getOwnedJob(userId, String(req.params.jobId));
  if (job.archivedAt) throw new AppError(404, "JOB_NOT_FOUND", "The job description was not found.");

  const data: Prisma.JobDescriptionUncheckedUpdateInput = {};
  const statusChanged = input.status !== undefined && input.status !== job.applicationStatus;
  if (statusChanged) {
    data.applicationStatus = input.status;
    data.statusChangedAt = new Date();
    // Moving to Applied records the date, unless one was given or already set.
    if (input.status === "APPLIED" && !job.appliedAt && input.appliedAt === undefined) data.appliedAt = todayUtc();
  }
  if (input.appliedAt !== undefined) data.appliedAt = input.appliedAt;
  if (input.followUpAt !== undefined) data.followUpAt = input.followUpAt;
  if (input.notes !== undefined) data.applicationNotes = input.notes;

  if (input.sentResumeId === null) {
    data.sentResumeId = null;
    data.sentResumeVersionId = null;
  } else if (input.sentResumeId !== undefined) {
    const resume = await prisma.resume.findFirst({ where: { id: input.sentResumeId, userId, archivedAt: null } });
    if (!resume) throw new AppError(404, "RESUME_NOT_FOUND", "The resume was not found.");
    // Keep the exact text that was sent, even if the resume is edited later.
    const version = await snapshotVersion(resume, `Sent to ${job.title}${job.company ? ` at ${job.company}` : ""}`, userId);
    data.sentResumeId = resume.id;
    data.sentResumeVersionId = version?.id ?? null;
  }

  const [updated] = await prisma.$transaction([
    prisma.jobDescription.update({ where: { id: job.id }, data, include: applicationInclude }),
    ...(statusChanged
      ? [prisma.applicationEvent.create({ data: { userId, jobDescriptionId: job.id, fromStatus: job.applicationStatus, toStatus: input.status! } })]
      : [])
  ]);
  const best = await bestChecksFor(userId, [job.id]);
  res.json({ job: { ...updated, bestCheck: best.get(job.id) ?? null } });
}));

router.post("/", asyncHandler(async (req, res) => {
  const input = jobInputSchema.parse(req.body);
  const job = await prisma.jobDescription.create({
    data: {
      userId: req.userId!,
      title: input.title,
      company: input.company,
      sourceText: input.sourceText,
      normalizedText: input.sourceText.replace(/\s+/g, " ").trim()
    }
  });
  res.status(201).json({ job });
}));

router.get("/:jobId", asyncHandler(async (req, res) => {
  const owned = await getOwnedJob(req.userId!, String(req.params.jobId));
  const [job, events, best] = await Promise.all([
    prisma.jobDescription.findUniqueOrThrow({ where: { id: owned.id }, include: applicationInclude }),
    prisma.applicationEvent.findMany({ where: { jobDescriptionId: owned.id }, orderBy: { createdAt: "desc" }, take: 50 }),
    bestChecksFor(req.userId!, [owned.id])
  ]);
  res.json({ job: { ...job, bestCheck: best.get(owned.id) ?? null }, events });
}));

router.patch("/:jobId", asyncHandler(async (req, res) => {
  const job = await getOwnedJob(req.userId!, String(req.params.jobId));
  const input = jobPatchSchema.parse(req.body);
  const sourceText = input.sourceText ?? job.sourceText;
  const updated = await prisma.jobDescription.update({
    where: { id: job.id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.company !== undefined ? { company: input.company } : {}),
      sourceText,
      normalizedText: sourceText.replace(/\s+/g, " ").trim()
    }
  });
  res.json({ job: updated });
}));

router.post("/:jobId/extract", asyncHandler(async (req, res) => {
  const job = await getOwnedJob(req.userId!, String(req.params.jobId));
  const metadata = await runMeteredAiCall(
    req.userId!,
    { operation: "job.extract", entityType: "JobDescription", entityId: job.id },
    () => aiProvider.extractJobDescription(job.sourceText)
  );
  const updated = await prisma.jobDescription.update({
    where: { id: job.id },
    data: { metadataJson: metadata as Prisma.InputJsonValue }
  });
  res.json({ job: updated, extraction: metadata });
}));

router.delete("/:jobId", asyncHandler(async (req, res) => {
  const job = await getOwnedJob(req.userId!, String(req.params.jobId));
  await prisma.jobDescription.update({
    where: { id: job.id },
    data: { archivedAt: new Date() }
  });
  res.status(204).send();
}));

export { router as jobRouter };
