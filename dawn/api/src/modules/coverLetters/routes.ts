import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { z } from "zod";
import { env } from "../../config/env";
import { prisma } from "../../db";
import { authenticate } from "../../middleware/auth";
import { aiProvider } from "../../services/ai";
import { withAiFallback } from "../../services/ai/fallback";
import { AppError, asyncHandler } from "../../utils/errors";
import { runMeteredAiCall } from "../aiWork/limits";
import { renderBuilderResumePdf } from "../resumeBuilder/pdf";
import { defaultResumeLayout, normalizeResumeContent, normalizeResumeLayout, type ResumeContent } from "../resumeBuilder/schema";
import { parseResumeForBuilder } from "../resumeImport/parser";
import { composeLetter, groundLetterParagraphs, MAX_LETTER_LENGTH, templateParagraphs } from "./draft";

const router = Router();

const PRINT_AUDIENCE = "cover-letter-print";

function perUserLimit(windowMs: number, limit: number, code: string, message: string) {
  return rateLimit({
    windowMs,
    limit,
    keyGenerator: (req) => `user:${req.userId}`,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new AppError(429, code, message))
  });
}

const draftLimit = perUserLimit(60 * 60 * 1000, 20, "COVER_LETTER_DRAFT_RATE_LIMITED", "Too many cover letter drafts. Please try again later.");
const pdfLimit = perUserLimit(10 * 60 * 1000, 10, "PDF_EXPORT_RATE_LIMITED", "Too many PDF exports. Please try again in a few minutes.");

type SourceResume = {
  id: string;
  sourceType: "BUILDER" | "IMPORTED";
  contentJson: unknown;
  layoutJson: unknown;
  plainText: string;
};

/** The resume's structured content and look. Uploads are read with the import parser, in memory only. */
function readResume(resume: SourceResume): { content: ResumeContent; layout: ReturnType<typeof normalizeResumeLayout> } {
  if (resume.sourceType === "IMPORTED") return { content: parseResumeForBuilder(resume.plainText).content, layout: normalizeResumeLayout(defaultResumeLayout) };
  try {
    return { content: normalizeResumeContent(resume.contentJson), layout: normalizeResumeLayout(resume.layoutJson ?? defaultResumeLayout) };
  } catch {
    throw new AppError(409, "RESUME_CONTENT_INVALID", "This resume contains invalid content and needs to be repaired.");
  }
}

/** Name, contact line, font, and accent for the top of the letter. */
function senderFor(resume: SourceResume | null, fallbackName: string) {
  if (!resume) return { name: fallbackName, contactLine: "", typographyKey: defaultResumeLayout.typographyKey, accentColor: defaultResumeLayout.accentColor };
  const { content, layout } = readResume(resume);
  const contact = content.contact;
  const place = [contact.city, contact.country].filter(Boolean).join(", ") || contact.location;
  const contactLine = [place, contact.phone, contact.email, ...(contact.links ?? []).map((link) => link.url.replace(/^https?:\/\/(www\.)?/, ""))]
    .filter(Boolean)
    .join(" · ");
  return { name: contact.name || fallbackName, contactLine, typographyKey: layout.typographyKey, accentColor: layout.accentColor };
}

async function ownedJob(userId: string, jobId: string) {
  const job = await prisma.jobDescription.findFirst({ where: { id: jobId, userId, archivedAt: null } });
  if (!job) throw new AppError(404, "JOB_NOT_FOUND", "The job was not found.");
  return job;
}

async function ownedResume(userId: string, resumeId: string) {
  const resume = await prisma.resume.findFirst({ where: { id: resumeId, userId, archivedAt: null } });
  if (!resume) throw new AppError(404, "RESUME_NOT_FOUND", "The resume was not found.");
  return resume;
}

// Opened by Chrome when rendering the PDF; authenticated by a short-lived print token instead of a session.
router.get("/:jobId/print-data", asyncHandler(async (req, res) => {
  const jobId = String(req.params.jobId);
  const token = typeof req.query.token === "string" ? req.query.token : "";
  let payload: JwtPayload;
  try {
    payload = jwt.verify(token, env.JWT_ACCESS_SECRET, { audience: PRINT_AUDIENCE }) as JwtPayload;
  } catch {
    throw new AppError(401, "INVALID_PRINT_TOKEN", "The cover letter print link is invalid or expired.");
  }
  if (payload.type !== PRINT_AUDIENCE || payload.jobId !== jobId || typeof payload.sub !== "string") {
    throw new AppError(401, "INVALID_PRINT_TOKEN", "The cover letter print link is invalid or expired.");
  }

  const letter = await prisma.coverLetter.findFirst({
    where: { jobDescriptionId: jobId, userId: payload.sub },
    include: { resume: true, jobDescription: { select: { title: true, company: true } }, user: { select: { name: true } } }
  });
  if (!letter) throw new AppError(404, "COVER_LETTER_NOT_FOUND", "The cover letter was not found.");
  res.set("Cache-Control", "no-store").json({
    body: letter.body,
    date: letter.updatedAt,
    job: letter.jobDescription,
    sender: senderFor(letter.resume, letter.user.name)
  });
}));

router.use(authenticate);

router.get("/:jobId", asyncHandler(async (req, res) => {
  const userId = req.userId!;
  const job = await ownedJob(userId, String(req.params.jobId));
  const [letter, latestBuilder] = await Promise.all([
    prisma.coverLetter.findUnique({ where: { jobDescriptionId: job.id }, select: { id: true, body: true, resumeId: true, updatedAt: true } }),
    prisma.resume.findFirst({ where: { userId, sourceType: "BUILDER", archivedAt: null }, orderBy: { updatedAt: "desc" }, select: { id: true } })
  ]);
  // Prefer the resume the letter already uses, then the one sent for this application, then the newest Builder resume.
  const suggestedResumeId = letter?.resumeId ?? job.sentResumeId ?? latestBuilder?.id ?? null;
  res.json({ letter, job: { id: job.id, title: job.title, company: job.company }, suggestedResumeId });
}));

// The name, contact line, font, and accent a letter based on this resume would use, for the live preview.
router.get("/:jobId/sender", asyncHandler(async (req, res) => {
  const userId = req.userId!;
  await ownedJob(userId, String(req.params.jobId));
  const resumeId = typeof req.query.resumeId === "string" && req.query.resumeId ? req.query.resumeId : null;
  const [resume, user] = await Promise.all([
    resumeId ? ownedResume(userId, resumeId) : Promise.resolve(null),
    prisma.user.findUnique({ where: { id: userId }, select: { name: true } })
  ]);
  res.json({ sender: senderFor(resume, user?.name ?? "") });
}));

const draftSchema = z.object({ resumeId: z.string().trim().min(1).max(80) }).strict();

// Drafts a letter without saving it. Uses AI when available; otherwise dawn's template.
router.post("/:jobId/draft", draftLimit, asyncHandler(async (req, res) => {
  const userId = req.userId!;
  const input = draftSchema.parse(req.body ?? {});
  const job = await ownedJob(userId, String(req.params.jobId));
  const resume = await ownedResume(userId, input.resumeId);
  const { content } = readResume(resume);
  const bestCheck = await prisma.analysis.findFirst({
    where: { userId, jobDescriptionId: job.id, status: "COMPLETED", overallScore: { not: null } },
    orderBy: [{ overallScore: "desc" }, { createdAt: "desc" }],
    select: { matchedKeywordsJson: true }
  });
  const matchedKeywords = Array.isArray(bestCheck?.matchedKeywordsJson)
    ? bestCheck!.matchedKeywordsJson.filter((term): term is string => typeof term === "string")
    : [];
  const template = templateParagraphs({ content, resumeText: resume.plainText, jobTitle: job.title, company: job.company, matchedKeywords });

  const response = await withAiFallback(
    "cover-letter-draft",
    req.id,
    async () => {
      const ai = await runMeteredAiCall(
        userId,
        { operation: "cover-letter.draft", entityType: "JobDescription", entityId: job.id },
        () => aiProvider.draftCoverLetter({ resumeText: resume.plainText, jobTitle: job.title, company: job.company ?? undefined, jobText: job.sourceText, matchedKeywords })
      );
      const grounded = groundLetterParagraphs(ai.paragraphs, resume.plainText, [job.title, job.company]);
      // A draft left with too little after grounding isn't worth showing; use the template instead.
      return grounded.paragraphs.length >= 2
        ? { paragraphs: grounded.paragraphs, removed: grounded.removed, usedTemplate: false }
        : { paragraphs: template, removed: grounded.removed, usedTemplate: true };
    },
    async () => ({ paragraphs: template, removed: 0, usedTemplate: true })
  );

  const notice = response.notice
    ? `${response.notice} dawn started from a template with your real details instead.`
    : response.source === "deterministic"
      ? "AI drafting isn't available, so dawn started from a template with your real details. Edit it to make it your own."
      : response.result.usedTemplate
        ? "The AI draft mentioned too many details that aren't in your resume, so dawn started from a template instead."
        : undefined;
  res.json({
    body: composeLetter(response.result.paragraphs, content.contact.name),
    source: response.source,
    removedSentences: response.result.removed,
    ...(notice ? { notice } : {})
  });
}));

const saveSchema = z.object({
  resumeId: z.string().trim().min(1).max(80).nullable().optional(),
  body: z.string().trim().min(1, "Write the letter before saving.").max(MAX_LETTER_LENGTH, `Keep the letter under ${MAX_LETTER_LENGTH.toLocaleString()} characters.`)
}).strict();

router.put("/:jobId", asyncHandler(async (req, res) => {
  const userId = req.userId!;
  const input = saveSchema.parse(req.body ?? {});
  const job = await ownedJob(userId, String(req.params.jobId));
  if (input.resumeId) await ownedResume(userId, input.resumeId);
  const resumeId = input.resumeId === undefined ? undefined : input.resumeId;
  const letter = await prisma.coverLetter.upsert({
    where: { jobDescriptionId: job.id },
    create: { userId, jobDescriptionId: job.id, body: input.body, resumeId: resumeId ?? null },
    update: { body: input.body, ...(resumeId !== undefined ? { resumeId } : {}) },
    select: { id: true, body: true, resumeId: true, updatedAt: true }
  });
  res.json({ letter });
}));

router.delete("/:jobId", asyncHandler(async (req, res) => {
  const userId = req.userId!;
  const job = await ownedJob(userId, String(req.params.jobId));
  await prisma.coverLetter.deleteMany({ where: { jobDescriptionId: job.id, userId } });
  res.status(204).send();
}));

router.post("/:jobId/export/pdf", pdfLimit, asyncHandler(async (req, res) => {
  const userId = req.userId!;
  const job = await ownedJob(userId, String(req.params.jobId));
  const letter = await prisma.coverLetter.findUnique({ where: { jobDescriptionId: job.id }, select: { id: true } });
  if (!letter) throw new AppError(404, "COVER_LETTER_NOT_FOUND", "Save the cover letter before downloading it.");

  const token = jwt.sign({ sub: userId, type: PRINT_AUDIENCE, jobId: job.id }, env.JWT_ACCESS_SECRET, { expiresIn: "2m", audience: PRINT_AUDIENCE });
  const printUrl = new URL(`/print/cover-letter/${encodeURIComponent(job.id)}`, env.WEB_APP_URL);
  printUrl.searchParams.set("token", token);
  let pdf: Uint8Array;
  try {
    pdf = await renderBuilderResumePdf(printUrl.toString());
  } catch (error) {
    if (error instanceof AppError && error.code === "PDF_EXPORT_BUSY") throw error;
    console.error({ requestId: req.id, jobId: job.id, operation: "cover-letter-pdf-export", error });
    throw new AppError(503, "PDF_EXPORT_FAILED", "PDF export failed. Try again, or copy the text instead.");
  }
  res.set({ "Content-Type": "application/pdf", "Content-Length": String(pdf.length), "Cache-Control": "no-store" });
  res.send(pdf);
}));

export { router as coverLetterRouter };
