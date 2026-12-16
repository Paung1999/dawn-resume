import { Prisma } from "@prisma/client";
import { Router, type RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import multer from "multer";
import { z } from "zod";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { env } from "../../config/env";
import { prisma } from "../../db";
import { authenticate } from "../../middleware/auth";
import { AppError, asyncHandler } from "../../utils/errors";
import { readUpload, removeUpload, saveUpload } from "../../services/storage/localStorage";
import { assertValidPhoto, deleteResumePhoto, MAX_PHOTO_BYTES, PHOTO_MIME_TYPE, readResumePhotoDataUrl } from "./photo";
import { buildPreviewSections, renderResumePlainText } from "./document";
import { renderBuilderResumePdf } from "./pdf";
import { normalizeBuilderSkillSuggestions, normalizeBuilderSummarySuggestions, normalizeBuilderExperienceSuggestions } from "./assistance";
import { aiProvider } from "../../services/ai";
import type { BuilderAssistanceInput, BuilderExperienceAssistanceInput } from "../../services/ai/types";
import { withAiFallback } from "../../services/ai/fallback";
import { MockResumeAiProvider } from "../../services/ai/mockProvider";
import { assertSpellcheckRateLimit } from "./spellcheckRateLimit";
import { assertResumeHealthRateLimit } from "./healthRateLimit";
import { runMeteredAiCall } from "../aiWork/limits";
import { checkLanguageTool, spellcheckRequestSchema } from "./spellcheck";
import {
  blankResumeContent,
  defaultResumeLayout,
  mergeResumeContent,
  mergeResumeLayout,
  normalizeResumeContent,
  normalizeResumeLayout,
  resumeContentSchema,
  resumeContentPatchSchema,
  resumeLayoutPatchSchema,
  type ResumeContentPatch,
  type ResumeLayoutPatch
} from "./schema";
import { validateResume } from "./validation";
import {
  getBuilderResumeHealthSnapshot,
  prepareBuilderResumeHealthCache,
  reviewBuilderResumeHealth
} from "./health";

const router = Router();
const deterministicBuilderProvider = new MockResumeAiProvider();

const PDF_EXPORTS_PER_USER_PER_WINDOW = 10;
const PDF_EXPORT_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

const pdfExportUserRateLimit = rateLimit({
  windowMs: PDF_EXPORT_RATE_LIMIT_WINDOW_MS,
  limit: PDF_EXPORTS_PER_USER_PER_WINDOW,
  keyGenerator: (req) => `user:${req.userId}`,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => next(new AppError(429, "PDF_EXPORT_RATE_LIMITED", "Too many PDF exports. Please try again in a few minutes."))
});

const PHOTO_UPLOADS_PER_USER_PER_HOUR = 30;

const photoUploadUserRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: PHOTO_UPLOADS_PER_USER_PER_HOUR,
  keyGenerator: (req) => `user:${req.userId}`,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => next(new AppError(429, "PHOTO_UPLOAD_RATE_LIMITED", "Too many photo uploads. Please try again later."))
});

const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 0 }
});

const photoUploadMiddleware: RequestHandler = (req, res, next) => {
  photoUpload.single("photo")(req, res, (error: unknown) => {
    if (!error) return next();
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return next(new AppError(413, "PHOTO_TOO_LARGE", "The photo cannot be larger than 1 MB."));
    }
    return next(new AppError(400, "PHOTO_UPLOAD_INVALID", "The photo upload could not be processed."));
  });
};

async function withBuilderFallback<T>(operation: string, requestId: string, providerCall: () => Promise<T>, fallbackCall: () => Promise<T>) {
  const response = await withAiFallback(operation, requestId, providerCall, fallbackCall);
  return response.notice
    ? { ...response, notice: `${response.notice} Showing deterministic examples instead; review each one before using it.` }
    : response;
}

const createResumeSchema = z.object({
  name: z.string().trim().min(1).max(120).default("Untitled resume"),
  content: resumeContentPatchSchema.optional(),
  layout: resumeLayoutPatchSchema.optional(),
  // The uploaded resume this draft was imported from. The upload itself is not changed.
  importedFromResumeId: z.string().trim().min(1).max(80).optional(),
  // The job check this draft was tailored from. The checked resume itself is not changed.
  tailoredFromAnalysisId: z.string().trim().min(1).max(80).optional()
}).strict().refine(
  (value) => !(value.importedFromResumeId && value.tailoredFromAnalysisId),
  "A resume can be imported or tailored, not both."
);

const updateResumeSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  content: resumeContentPatchSchema.optional(),
  layout: resumeLayoutPatchSchema.optional(),
  expectedUpdatedAt: z.string().datetime().optional()
}).strict().refine(
  (value) => value.name !== undefined || value.content !== undefined || value.layout !== undefined,
  "Provide at least one resume change."
);

const createVersionSchema = z.object({
  label: z.string().trim().min(1).max(120).optional()
}).strict();

const builderAssistanceSchema = z.object({
  targetRole: z.string().trim().min(1).max(180).optional(),
  industry: z.string().trim().min(1).max(160).optional()
}).strict();

const builderExperienceAssistanceSchema = z.object({
  jobTitle: z.string().trim().max(120).optional(),
  employer: z.string().trim().max(120).optional(),
  employmentType: z.string().trim().max(80).optional(),
  current: z.boolean().optional(),
  bullets: z.array(z.string().trim().max(500)).max(30).optional()
}).strict();

const validateResumeRequestSchema = z.object({ content: resumeContentSchema }).strict();

async function getOwnedBuilderResume(userId: string, resumeId: string) {
  const resume = await prisma.resume.findFirst({
    where: { id: resumeId, userId, sourceType: "BUILDER", archivedAt: null }
  });
  if (!resume) throw new AppError(404, "RESUME_NOT_FOUND", "The builder resume was not found.");
  return resume;
}

function issueResumePrintToken(userId: string, resumeId: string) {
  return jwt.sign(
    { sub: userId, type: "resume-print", resumeId },
    env.JWT_ACCESS_SECRET,
    { expiresIn: "2m", audience: "resume-print" }
  );
}

/** The web app page that shows a resume as it prints. PDF export and the mobile app's preview both open it. */
function resumePrintUrl(resumeId: string, token: string) {
  const url = new URL(`/print/resume/${encodeURIComponent(resumeId)}`, env.WEB_APP_URL);
  url.searchParams.set("token", token);
  return url.toString();
}

router.get("/:resumeId/print-data", asyncHandler(async (req, res) => {
  const resumeId = String(req.params.resumeId);
  const token = typeof req.query.token === "string" ? req.query.token : "";
  if (!token) throw new AppError(401, "INVALID_PRINT_TOKEN", "The resume print link is invalid or expired.");
  let payload: JwtPayload;
  try {
    payload = jwt.verify(token, env.JWT_ACCESS_SECRET, { audience: "resume-print" }) as JwtPayload;
  } catch {
    throw new AppError(401, "INVALID_PRINT_TOKEN", "The resume print link is invalid or expired.");
  }
  if (payload.type !== "resume-print" || payload.resumeId !== resumeId || typeof payload.sub !== "string") {
    throw new AppError(401, "INVALID_PRINT_TOKEN", "The resume print link is invalid or expired.");
  }

  const resume = await getOwnedBuilderResume(payload.sub, resumeId);
  const { content, layout } = parseStoredResume(resume);
  const photo = await readResumePhotoDataUrl(resume.id);
  res.set("Cache-Control", "no-store").json({ content, layout, photo });
}));

router.use(authenticate);

function parseStoredResume(resume: { contentJson: unknown; layoutJson: unknown }) {
  try {
    const content = normalizeResumeContent(resume.contentJson);
    const layout = normalizeResumeLayout(resume.layoutJson ?? defaultResumeLayout);
    return { content, layout };
  } catch {
    throw new AppError(409, "RESUME_CONTENT_INVALID", "This builder resume contains invalid structured content and needs to be repaired.");
  }
}

function toResumeResponse(resume: {
  id: string;
  name: string;
  sourceType: string;
  status: string;
  contentJson: unknown;
  layoutJson: unknown;
  plainText: string;
  createdAt: Date;
  updatedAt: Date;
  archivedAt: Date | null;
}) {
  const { content, layout } = parseStoredResume(resume);
  return {
    id: resume.id,
    name: resume.name,
    sourceType: resume.sourceType,
    status: resume.status,
    content,
    layout,
    plainText: resume.plainText,
    createdAt: resume.createdAt,
    updatedAt: resume.updatedAt,
    archivedAt: resume.archivedAt
  };
}

function jsonValue(value: unknown) {
  return value as Prisma.InputJsonValue;
}

router.get("/", asyncHandler(async (req, res) => {
  const resumes = await prisma.resume.findMany({
    where: { userId: req.userId!, sourceType: "BUILDER", archivedAt: null },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      name: true,
      sourceType: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      layoutJson: true
    }
  });
  // Send only the template key, not the whole layout, so the list can tell similarly named drafts apart.
  res.json({ data: resumes.map(({ layoutJson, ...resume }) => ({ ...resume, templateKey: listTemplateKey(layoutJson) })) });
}));

function listTemplateKey(layoutJson: unknown) {
  try {
    return normalizeResumeLayout(layoutJson ?? defaultResumeLayout).templateKey;
  } catch {
    return undefined;
  }
}

router.post("/", asyncHandler(async (req, res) => {
  const input = createResumeSchema.parse(req.body);
  const importSource = input.importedFromResumeId
    ? await prisma.resume.findFirst({
        where: { id: input.importedFromResumeId, userId: req.userId!, sourceType: "IMPORTED", archivedAt: null },
        select: { name: true }
      })
    : null;
  if (input.importedFromResumeId && !importSource) {
    throw new AppError(404, "IMPORT_SOURCE_NOT_FOUND", "The uploaded resume to import from was not found.");
  }
  const tailorSource = input.tailoredFromAnalysisId
    ? await prisma.analysis.findFirst({
        where: { id: input.tailoredFromAnalysisId, userId: req.userId!, resume: { sourceType: "BUILDER" } },
        select: { resume: { select: { name: true } }, jobDescription: { select: { title: true } } }
      })
    : null;
  if (input.tailoredFromAnalysisId && !tailorSource) {
    throw new AppError(404, "TAILOR_SOURCE_NOT_FOUND", "The job check to tailor from was not found.");
  }
  const firstVersionLabel = importSource
    ? `Imported from ${importSource.name}`
    : tailorSource
      ? `Tailored from ${tailorSource.resume.name} for ${tailorSource.jobDescription.title}`
      : "Initial draft";
  const content = mergeResumeContent(
    normalizeResumeContent(blankResumeContent),
    (input.content ?? {}) as ResumeContentPatch
  );
  const layout = normalizeResumeLayout(input.layout ?? {});
  const plainText = renderResumePlainText(content);
  const resumeHealthCache = prepareBuilderResumeHealthCache(content);

  const resume = await prisma.resume.create({
    data: {
      userId: req.userId!,
      name: input.name,
      sourceType: "BUILDER",
      contentJson: jsonValue(content),
      layoutJson: jsonValue(layout),
      resumeHealthCacheJson: resumeHealthCache as Prisma.InputJsonValue,
      plainText,
      status: "DRAFT",
      versions: {
        create: {
          versionNumber: 1,
          label: firstVersionLabel.slice(0, 120),
          contentJson: jsonValue(content),
          layoutJson: jsonValue(layout),
          plainText,
          createdBy: req.userId!
        }
      }
    }
  });

  res.status(201).json({ resume: toResumeResponse(resume) });
}));

router.get("/:resumeId/preview", asyncHandler(async (req, res) => {
  const resume = await getOwnedBuilderResume(req.userId!, String(req.params.resumeId));
  const { content, layout } = parseStoredResume(resume);

  res.json({
    resume: {
      id: resume.id,
      name: resume.name,
      sourceType: resume.sourceType,
      status: resume.status,
      createdAt: resume.createdAt,
      updatedAt: resume.updatedAt
    },
    content,
    layout,
    plainText: renderResumePlainText(content),
    sections: buildPreviewSections(content)
  });
}));

router.post("/:resumeId/print-token", asyncHandler(async (req, res) => {
  const resume = await getOwnedBuilderResume(req.userId!, String(req.params.resumeId));
  const token = issueResumePrintToken(req.userId!, resume.id);
  res.set("Cache-Control", "no-store").json({ token, url: resumePrintUrl(resume.id, token) });
}));

router.post("/:resumeId/export/pdf", pdfExportUserRateLimit, asyncHandler(async (req, res) => {
  const resume = await getOwnedBuilderResume(req.userId!, String(req.params.resumeId));
  const token = issueResumePrintToken(req.userId!, resume.id);
  let pdf: Uint8Array;
  try {
    pdf = await renderBuilderResumePdf(resumePrintUrl(resume.id, token));
  } catch (error) {
    if (error instanceof AppError && error.code === "PDF_EXPORT_BUSY") throw error;
    console.error({ requestId: req.id, resumeId: resume.id, operation: "resume-pdf-export", error });
    throw new AppError(503, "PDF_EXPORT_FAILED", "PDF export failed. Try again, or download the resume as text.");
  }
  res.set({
    "Content-Type": "application/pdf",
    "Content-Length": String(pdf.length),
    "Cache-Control": "no-store"
  });
  res.send(pdf);
}));

export const spellcheckHandler = asyncHandler(async (req, res) => {
  const resume = await getOwnedBuilderResume(req.userId!, String(req.params.resumeId));
  const input = spellcheckRequestSchema.parse(req.body ?? {});
  assertSpellcheckRateLimit(req.userId!, req.ip);

  const issues = (await Promise.all(input.fields.map(async (field) => {
    const matches = await checkLanguageTool(field.text, input.language);
    return matches.map((match) => ({
      fieldId: field.id,
      offset: match.offset,
      length: match.length,
      message: match.message,
      ruleId: match.ruleId,
      replacements: match.replacements
    }));
  }))).flat();

  res.json({ issues });
});

router.post("/:resumeId/spellcheck", spellcheckHandler);

router.post("/:resumeId/validate", asyncHandler(async (req, res) => {
  await getOwnedBuilderResume(req.userId!, String(req.params.resumeId));
  const { content } = validateResumeRequestSchema.parse(req.body ?? {});
  res.set("Cache-Control", "no-store").json({ issues: validateResume(content) });
}));

/**
 * Context for AI suggestions. The request and the resume's headline come first; the user's career
 * preferences from Settings fill in whatever they leave out.
 */
export async function assistanceInputFor(
  userId: string,
  content: ReturnType<typeof parseStoredResume>["content"],
  input: z.infer<typeof builderAssistanceSchema>
): Promise<BuilderAssistanceInput> {
  const preferences = await prisma.userPreference.findUnique({ where: { userId } });
  return {
    resumeText: renderResumePlainText(content),
    personName: content.contact.name,
    targetRole: input.targetRole || content.contact.headline || preferences?.targetRole || undefined,
    industry: input.industry || preferences?.industry || undefined,
    experienceLevel: preferences?.experienceLevel || undefined
  };
}

router.post("/:resumeId/ai/skill-suggestions", asyncHandler(async (req, res) => {
  const input = builderAssistanceSchema.parse(req.body ?? {});
  const resume = await getOwnedBuilderResume(req.userId!, String(req.params.resumeId));
  const { content } = parseStoredResume(resume);
  const assistanceInput = await assistanceInputFor(req.userId!, content, input);
  const response = await withBuilderFallback(
    "skill-suggestions",
    req.id,
    async () => normalizeBuilderSkillSuggestions(await runMeteredAiCall(
      req.userId!,
      { operation: "builder.skill-suggestions", entityType: "Resume", entityId: resume.id },
      () => aiProvider.suggestBuilderSkills(assistanceInput)
    ), assistanceInput),
    async () => normalizeBuilderSkillSuggestions(await deterministicBuilderProvider.suggestBuilderSkills(assistanceInput), assistanceInput)
  );
  res.json({
    ...response.result,
    source: response.source,
    ...(response.notice ? { notice: response.notice } : {}),
    generatedAt: new Date().toISOString()
  });
}));

router.post("/:resumeId/ai/summary-suggestions", asyncHandler(async (req, res) => {
  const input = builderAssistanceSchema.parse(req.body ?? {});
  const resume = await getOwnedBuilderResume(req.userId!, String(req.params.resumeId));
  const { content } = parseStoredResume(resume);
  const assistanceInput = await assistanceInputFor(req.userId!, content, input);
  const response = await withBuilderFallback(
    "summary-suggestions",
    req.id,
    async () => normalizeBuilderSummarySuggestions(await runMeteredAiCall(
      req.userId!,
      { operation: "builder.summary-suggestions", entityType: "Resume", entityId: resume.id },
      () => aiProvider.generateBuilderSummarySuggestions(assistanceInput)
    ), assistanceInput),
    async () => normalizeBuilderSummarySuggestions(await deterministicBuilderProvider.generateBuilderSummarySuggestions(assistanceInput), assistanceInput)
  );
  res.json({
    ...response.result,
    source: response.source,
    ...(response.notice ? { notice: response.notice } : {}),
    generatedAt: new Date().toISOString()
  });
}));

router.post("/:resumeId/ai/experience-suggestions", asyncHandler(async (req, res) => {
  const resume = await getOwnedBuilderResume(req.userId!, String(req.params.resumeId));
  const { bullets, ...entry } = builderExperienceAssistanceSchema.parse(req.body ?? {});
  const { content } = parseStoredResume(resume);
  // Same resume and career-preference context the skill and summary suggestions get.
  const { resumeText, industry, experienceLevel } = await assistanceInputFor(req.userId!, content, {});
  const assistanceInput: BuilderExperienceAssistanceInput = {
    ...entry,
    existingBullets: (bullets ?? []).filter(Boolean),
    resumeText,
    industry,
    experienceLevel
  };
  const response = await withBuilderFallback(
    "experience-suggestions",
    req.id,
    async () => normalizeBuilderExperienceSuggestions(await runMeteredAiCall(
      req.userId!,
      { operation: "builder.experience-suggestions", entityType: "Resume", entityId: resume.id },
      () => aiProvider.suggestBuilderExperience(assistanceInput)
    ), assistanceInput),
    async () => normalizeBuilderExperienceSuggestions(await deterministicBuilderProvider.suggestBuilderExperience(assistanceInput), assistanceInput)
  );
  res.json({ ...response.result, source: response.source, ...(response.notice ? { notice: response.notice } : {}), generatedAt: new Date().toISOString() });
}));

router.get("/:resumeId/versions", asyncHandler(async (req, res) => {
  const resume = await getOwnedBuilderResume(req.userId!, String(req.params.resumeId));
  const versions = await prisma.resumeVersion.findMany({
    where: { resumeId: resume.id },
    orderBy: { versionNumber: "desc" },
    select: {
      id: true,
      versionNumber: true,
      label: true,
      contentJson: true,
      layoutJson: true,
      plainText: true,
      createdAt: true,
      createdBy: true
    }
  });

  res.json({
    data: versions.map((version) => {
      const { content, layout } = parseStoredResume(version);
      return { ...version, content, layout };
    })
  });
}));

router.get("/:resumeId", asyncHandler(async (req, res) => {
  const resume = await getOwnedBuilderResume(req.userId!, String(req.params.resumeId));
  res.json({ resume: toResumeResponse(resume) });
}));

// Answers 204 when the resume has no photo, so the Builder can ask on every load without logging a failed request.
router.get("/:resumeId/photo", asyncHandler(async (req, res) => {
  const resume = await getOwnedBuilderResume(req.userId!, String(req.params.resumeId));
  const photo = await prisma.resumePhoto.findUnique({ where: { resumeId: resume.id } });
  res.set("Cache-Control", "private, no-store");
  if (!photo) return void res.status(204).send();
  let bytes: Buffer;
  try {
    bytes = await readUpload(photo.storageKey);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return void res.status(204).send();
    throw error;
  }
  res.set({ "Content-Type": photo.mimeType, "Content-Length": String(bytes.length), "Content-Disposition": "inline" });
  res.send(bytes);
}));

router.put("/:resumeId/photo", photoUploadUserRateLimit, photoUploadMiddleware, asyncHandler(async (req, res) => {
  const resume = await getOwnedBuilderResume(req.userId!, String(req.params.resumeId));
  if (!req.file) throw new AppError(400, "PHOTO_FILE_REQUIRED", "Attach a photo using the `photo` field.");
  assertValidPhoto(req.file.buffer);

  const storageKey = await saveUpload(req.userId!, ".jpg", req.file.buffer);
  let previousKey: string | undefined;
  let photo: { updatedAt: Date; sizeBytes: number };
  try {
    const existing = await prisma.resumePhoto.findUnique({ where: { resumeId: resume.id }, select: { storageKey: true } });
    previousKey = existing?.storageKey;
    const data = { storageKey, mimeType: PHOTO_MIME_TYPE, sizeBytes: req.file.buffer.length };
    photo = await prisma.resumePhoto.upsert({
      where: { resumeId: resume.id },
      create: { resumeId: resume.id, ...data },
      update: data,
      select: { updatedAt: true, sizeBytes: true }
    });
  } catch (error) {
    await removeUpload(storageKey).catch(() => undefined);
    throw error;
  }
  if (previousKey && previousKey !== storageKey) {
    await removeUpload(previousKey).catch((error: unknown) => console.error({ requestId: req.id, resumeId: resume.id, operation: "resume-photo-replace-cleanup", error }));
  }
  res.set("Cache-Control", "no-store").json({ photo });
}));

router.delete("/:resumeId/photo", asyncHandler(async (req, res) => {
  const resume = await getOwnedBuilderResume(req.userId!, String(req.params.resumeId));
  await deleteResumePhoto(resume.id);
  res.status(204).send();
}));

router.get("/:resumeId/health", asyncHandler(async (req, res) => {
  const resume = await getOwnedBuilderResume(req.userId!, String(req.params.resumeId));
  const { content } = parseStoredResume(resume);
  const cache = prepareBuilderResumeHealthCache(content, resume.resumeHealthCacheJson);
  if (JSON.stringify(cache) !== JSON.stringify(resume.resumeHealthCacheJson)) {
    await prisma.resume.updateMany({
      where: { id: resume.id, userId: req.userId!, updatedAt: resume.updatedAt },
      data: { resumeHealthCacheJson: cache as Prisma.InputJsonValue, updatedAt: resume.updatedAt }
    });
  }
  res.set("Cache-Control", "no-store").json(getBuilderResumeHealthSnapshot(content, cache));
}));

router.post("/:resumeId/health/review", asyncHandler(async (req, res) => {
  const resume = await getOwnedBuilderResume(req.userId!, String(req.params.resumeId));
  const { content } = parseStoredResume(resume);
  const existingCache = prepareBuilderResumeHealthCache(content, resume.resumeHealthCacheJson);
  const hasFreshReview = existingCache.fullReview?.contentHash === existingCache.contentHash;
  if (!hasFreshReview) assertResumeHealthRateLimit(req.userId!, req.ip);

  const { cache, snapshot } = await reviewBuilderResumeHealth(
    content,
    existingCache,
    env.AI_PROVIDER,
    (input) => runMeteredAiCall(
      req.userId!,
      { operation: "builder.health-review", entityType: "Resume", entityId: resume.id },
      () => aiProvider.analyzeResumeHealth(input)
    )
  );
  if (JSON.stringify(cache) !== JSON.stringify(resume.resumeHealthCacheJson)) {
    const saved = await prisma.resume.updateMany({
      where: { id: resume.id, userId: req.userId!, updatedAt: resume.updatedAt },
      data: { resumeHealthCacheJson: cache as Prisma.InputJsonValue, updatedAt: resume.updatedAt }
    });
    if (saved.count === 0) throw new AppError(409, "RESUME_HEALTH_STALE", "Resume content changed during the review. Run the health check again.");
  }
  res.set("Cache-Control", "no-store").json(snapshot);
}));

router.patch("/:resumeId", asyncHandler(async (req, res) => {
  const input = updateResumeSchema.parse(req.body);
  const resume = await getOwnedBuilderResume(req.userId!, String(req.params.resumeId));

  if (input.expectedUpdatedAt && new Date(input.expectedUpdatedAt).getTime() !== resume.updatedAt.getTime()) {
    throw new AppError(409, "RESUME_EDIT_CONFLICT", "The resume changed elsewhere. Reload it before saving these edits.");
  }

  const current = parseStoredResume(resume);
  const content = input.content
    ? mergeResumeContent(current.content, input.content as ResumeContentPatch)
    : current.content;
  const layout = input.layout
    ? mergeResumeLayout(current.layout, input.layout as ResumeLayoutPatch)
    : current.layout;
  const plainText = renderResumePlainText(content);
  const resumeHealthCache = prepareBuilderResumeHealthCache(content, resume.resumeHealthCacheJson);

  const [updated] = await prisma.resume.updateManyAndReturn({
    where: { id: resume.id, userId: req.userId!, updatedAt: resume.updatedAt },
    data: {
      ...(input.name ? { name: input.name } : {}),
      contentJson: jsonValue(content),
      layoutJson: jsonValue(layout),
      resumeHealthCacheJson: resumeHealthCache as Prisma.InputJsonValue,
      plainText
    }
  });
  if (!updated) {
    throw new AppError(409, "RESUME_EDIT_CONFLICT", "The resume changed elsewhere. Reload it before saving these edits.");
  }

  res.json({ resume: toResumeResponse(updated) });
}));

router.post("/:resumeId/versions", asyncHandler(async (req, res) => {
  const input = createVersionSchema.parse(req.body ?? {});
  const resume = await getOwnedBuilderResume(req.userId!, String(req.params.resumeId));
  const { content, layout } = parseStoredResume(resume);
  const plainText = renderResumePlainText(content);

  try {
    const version = await prisma.$transaction(async (tx) => {
      const latest = await tx.resumeVersion.findFirst({
        where: { resumeId: resume.id },
        orderBy: { versionNumber: "desc" },
        select: { versionNumber: true }
      });
      return tx.resumeVersion.create({
        data: {
          resumeId: resume.id,
          versionNumber: (latest?.versionNumber ?? 0) + 1,
          label: input.label,
          contentJson: jsonValue(content),
          layoutJson: jsonValue(layout),
          plainText,
          createdBy: req.userId!
        }
      });
    });
    res.status(201).json({ version });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError(409, "RESUME_VERSION_CONFLICT", "The resume version changed while it was being saved. Try again.");
    }
    throw error;
  }
}));

router.delete("/:resumeId", asyncHandler(async (req, res) => {
  const resume = await getOwnedBuilderResume(req.userId!, String(req.params.resumeId));
  await prisma.resume.update({
    where: { id: resume.id },
    data: { status: "ARCHIVED", archivedAt: new Date() }
  });
  // Deleted resumes can't be restored, so their photo goes now rather than with the account.
  await deleteResumePhoto(resume.id).catch((error: unknown) => console.error({ requestId: req.id, resumeId: resume.id, operation: "resume-photo-archive-cleanup", error }));
  res.status(204).send();
}));

export { router as resumeBuilderRouter };
