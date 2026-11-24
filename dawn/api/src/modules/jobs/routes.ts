import { Router } from "express";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "../../db";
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

router.get("/", asyncHandler(async (req, res) => {
  const jobs = await prisma.jobDescription.findMany({
    where: { userId: req.userId!, archivedAt: null },
    orderBy: { updatedAt: "desc" }
  });
  res.json({ data: jobs });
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
  const job = await getOwnedJob(req.userId!, String(req.params.jobId));
  res.json({ job });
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
