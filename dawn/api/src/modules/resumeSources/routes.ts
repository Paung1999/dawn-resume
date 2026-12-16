import { Router, type RequestHandler } from "express";
import { Prisma } from "@prisma/client";
import { rateLimit } from "express-rate-limit";
import mammoth from "mammoth";
import multer from "multer";
import { prisma } from "../../db";
import { env } from "../../config/env";
import { authenticate } from "../../middleware/auth";
import { extractResumeText, formatFromFilename, runWithResumeFileProcessing } from "../../services/resumeFile/extractor";
import { uploadedFileName } from "../../services/resumeFile/uploadName";
import { assertDocxWithinLimits } from "../../services/resumeFile/docxLimits";
import { readUpload, removeUpload, saveUpload } from "../../services/storage/localStorage";
import { aiProvider } from "../../services/ai";
import { withAiFallback } from "../../services/ai/fallback";
import { AppError, asyncHandler } from "../../utils/errors";
import { runMeteredAiCall } from "../aiWork/limits";
import { usesTokenTransport } from "../auth/session";
import { parseResumeForBuilder } from "../resumeImport/parser";
import { groundImportDraft, mergeImportDrafts } from "../resumeImport/grounding";

const router = Router();
router.use(authenticate);

const UPLOADS_PER_USER_PER_HOUR = 10;
const UPLOAD_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

const uploadUserRateLimit = rateLimit({
  windowMs: UPLOAD_RATE_LIMIT_WINDOW_MS,
  limit: UPLOADS_PER_USER_PER_HOUR,
  keyGenerator: (req) => `user:${req.userId}`,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => next(new AppError(429, "RESUME_UPLOAD_RATE_LIMITED", "Too many resume uploads. Please try again later."))
});

const SOURCE_PREVIEWS_PER_USER_PER_WINDOW = 60;
const SOURCE_PREVIEW_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const MAX_PREVIEW_IMAGE_BYTES = 15 * 1024 * 1024;

const sourcePreviewUserRateLimit = rateLimit({
  windowMs: SOURCE_PREVIEW_RATE_LIMIT_WINDOW_MS,
  limit: SOURCE_PREVIEWS_PER_USER_PER_WINDOW,
  keyGenerator: (req) => `user:${req.userId}`,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => next(new AppError(429, "RESUME_PREVIEW_RATE_LIMITED", "Too many document previews. Please try again later."))
});

const IMPORT_PREVIEWS_PER_USER_PER_HOUR = 20;

const importPreviewUserRateLimit = rateLimit({
  windowMs: UPLOAD_RATE_LIMIT_WINDOW_MS,
  limit: IMPORT_PREVIEWS_PER_USER_PER_HOUR,
  keyGenerator: (req) => `user:${req.userId}`,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => next(new AppError(429, "RESUME_IMPORT_RATE_LIMITED", "Too many resume imports. Please try again later."))
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_BYTES, files: 1 }
});

const uploadMiddleware: RequestHandler = (req, res, next) => {
  upload.single("file")(req, res, (error: unknown) => {
    if (!error) return next();
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return next(new AppError(413, "RESUME_FILE_TOO_LARGE", `The resume file cannot exceed ${Math.floor(env.MAX_UPLOAD_BYTES / 1024 / 1024)} MB.`));
    }
    return next(new AppError(400, "RESUME_UPLOAD_INVALID", "The resume upload could not be processed."));
  });
};

function hasExpectedMimeType(format: "PDF" | "DOCX" | "TXT", mimeType: string) {
  if (!mimeType || mimeType === "application/octet-stream") return true;
  if (format === "PDF") return mimeType === "application/pdf";
  if (format === "DOCX") return mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  return mimeType === "text/plain";
}

function contentForPrisma(value: Record<string, unknown>) {
  return value as Prisma.InputJsonValue;
}

async function getOwnedResume(userId: string, resumeId: string) {
  const resume = await prisma.resume.findFirst({ where: { id: resumeId, userId } });
  if (!resume) throw new AppError(404, "RESUME_NOT_FOUND", "The resume was not found.");
  return resume;
}

router.get("/", asyncHandler(async (req, res) => {
  const resumes = await prisma.resume.findMany({
    where: { userId: req.userId!, sourceType: "IMPORTED", archivedAt: null },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true, name: true, sourceType: true, status: true,
      createdAt: true, updatedAt: true, archivedAt: true
    }
  });
  res.json({ data: resumes });
}));

router.post("/uploads", uploadUserRateLimit, uploadMiddleware, asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError(400, "RESUME_FILE_REQUIRED", "Attach a resume file using the `file` field.");

  const fileName = uploadedFileName(req.file.originalname, usesTokenTransport(req));
  const format = formatFromFilename(fileName);
  if (!format) {
    throw new AppError(415, "RESUME_FILE_TYPE_UNSUPPORTED", "Only PDF, DOCX, and TXT resumes are supported.");
  }
  if (!hasExpectedMimeType(format, req.file.mimetype)) {
    throw new AppError(415, "RESUME_FILE_TYPE_MISMATCH", "The file extension and MIME type do not match.");
  }

  const extracted = await extractResumeText(format, req.file.buffer, env.MAX_RESUME_PAGES);
  const extension = format === "DOCX" ? ".docx" : format === "PDF" ? ".pdf" : ".txt";
  const storageKey = await saveUpload(req.userId!, extension, req.file.buffer);

  try {
    const resume = await prisma.$transaction(async (tx) => {
      const created = await tx.resume.create({
        data: {
          userId: req.userId!,
          name: fileName.replace(/\.[^.]+$/, "").trim() || "Imported resume",
          sourceType: "IMPORTED",
          contentJson: { sourceType: "IMPORTED", sections: {}, extractedText: extracted.text } as Prisma.InputJsonValue,
          plainText: extracted.text,
          status: "ACTIVE",
          files: {
            create: {
              fileName,
              mimeType: req.file!.mimetype || "application/octet-stream",
              format,
              storageKey,
              sizeBytes: req.file!.size,
              pageCount: extracted.pageCount,
              extractedText: extracted.text,
              extractionStatus: "READY",
              extractionWarningsJson: extracted.warnings as Prisma.InputJsonValue
            }
          },
          versions: {
            create: {
              versionNumber: 1,
              contentJson: { sourceType: "IMPORTED", extractedText: extracted.text } as Prisma.InputJsonValue,
              plainText: extracted.text,
              createdBy: req.userId!
            }
          }
        },
        include: { files: { orderBy: { createdAt: "desc" }, take: 1 } }
      });
      return created;
    });

    const file = resume.files[0];
    res.status(201).json({
      resume: { ...resume, files: undefined },
      file: {
        id: file.id,
        fileName: file.fileName,
        mimeType: file.mimeType,
        format: file.format,
        sizeBytes: file.sizeBytes,
        pageCount: file.pageCount,
        extractionStatus: file.extractionStatus,
        warnings: file.extractionWarningsJson
      }
    });
  } catch (error) {
    await removeUpload(storageKey);
    throw error;
  }
}));

router.get("/:resumeId/preview", asyncHandler(async (req, res) => {
  const resume = await getOwnedResume(req.userId!, String(req.params.resumeId));
  const file = await prisma.resumeFile.findFirst({
    where: { resumeId: resume.id },
    orderBy: { createdAt: "desc" }
  });

  res.json({
    resume: {
      id: resume.id,
      name: resume.name,
      sourceType: resume.sourceType,
      status: resume.status,
      createdAt: resume.createdAt,
      updatedAt: resume.updatedAt,
      contentJson: resume.contentJson,
      plainText: resume.plainText
    },
    file: file ? {
      id: file.id,
      fileName: file.fileName,
      mimeType: file.mimeType,
      format: file.format,
      sizeBytes: file.sizeBytes,
      pageCount: file.pageCount,
      extractionStatus: file.extractionStatus,
      warnings: file.extractionWarningsJson
    } : null,
    preview: {
      kind: file ? "EXTRACTED_TEXT" : "STRUCTURED_CONTENT",
      text: file?.extractedText ?? resume.plainText
    }
  });
}));

router.get("/:resumeId/source-file", asyncHandler(async (req, res) => {
  const resume = await getOwnedResume(req.userId!, String(req.params.resumeId));
  const file = await prisma.resumeFile.findFirst({ where: { resumeId: resume.id }, orderBy: { createdAt: "desc" } });
  if (!file) throw new AppError(404, "RESUME_FILE_NOT_FOUND", "The resume has no uploaded source file.");

  res.type(file.mimeType);
  res.send(await readUpload(file.storageKey));
}));

router.get("/:resumeId/source-preview", sourcePreviewUserRateLimit, asyncHandler(async (req, res) => {
  const resume = await getOwnedResume(req.userId!, String(req.params.resumeId));
  const file = await prisma.resumeFile.findFirst({ where: { resumeId: resume.id }, orderBy: { createdAt: "desc" } });
  if (!file) throw new AppError(404, "RESUME_FILE_NOT_FOUND", "The resume has no uploaded source file.");
  if (file.format !== "DOCX") throw new AppError(409, "RESUME_VISUAL_PREVIEW_UNAVAILABLE", "Visual source preview is only needed for DOCX uploads.");

  const buffer = await readUpload(file.storageKey);
  const result = await runWithResumeFileProcessing(async () => {
    try {
      assertDocxWithinLimits(buffer);
    } catch {
      throw new AppError(409, "RESUME_VISUAL_PREVIEW_UNAVAILABLE", "A visual preview is not available for this DOCX. The ATS-readable text is still available.");
    }

    // A single image part can be referenced many times, so cap the total image data embedded in the preview.
    let embeddedImageBytes = 0;
    let omittedImages = 0;
    const converted = await mammoth.convertToHtml({ buffer }, {
      convertImage: mammoth.images.imgElement(async (image) => {
        if (embeddedImageBytes >= MAX_PREVIEW_IMAGE_BYTES) {
          omittedImages += 1;
          return { src: "" };
        }
        const data = await image.read("base64");
        embeddedImageBytes += data.length;
        if (embeddedImageBytes > MAX_PREVIEW_IMAGE_BYTES) {
          omittedImages += 1;
          return { src: "" };
        }
        return { src: `data:${image.contentType};base64,${data}` };
      })
    });
    return { converted, omittedImages };
  });
  const warnings = result.converted.messages.map((message) => message.message);
  if (result.omittedImages > 0) {
    warnings.push(`${result.omittedImages} image(s) were left out of the preview because the document's images are too large.`);
  }
  res.json({ format: file.format, html: result.converted.value, warnings });
}));

/**
 * The text to import from. A PDF is read again from the stored file, so uploads made before the
 * reader learned page order (and other improvements) import as well as new ones. The stored text is
 * used when the file cannot be read.
 */
async function readImportText(storedText: string, file?: { format: string; storageKey: string }) {
  if (file?.format !== "PDF") return storedText;
  try {
    const extracted = await extractResumeText("PDF", await readUpload(file.storageKey), env.MAX_RESUME_PAGES);
    return extracted.text;
  } catch {
    return storedText;
  }
}

// Reads an uploaded resume into Builder sections for the user to review. Nothing is saved here; the
// user creates the Builder resume afterwards with POST /v1/resumes.
router.post("/:resumeId/builder-import/preview", importPreviewUserRateLimit, asyncHandler(async (req, res) => {
  const resume = await prisma.resume.findFirst({
    where: { id: String(req.params.resumeId), userId: req.userId!, sourceType: "IMPORTED", archivedAt: null },
    include: { files: { orderBy: { createdAt: "desc" }, take: 1 } }
  });
  if (!resume) throw new AppError(404, "RESUME_NOT_FOUND", "The uploaded resume was not found.");

  const text = await readImportText(resume.plainText, resume.files?.[0]);
  const rules = parseResumeForBuilder(text);
  const response = await withAiFallback(
    "builder-import",
    req.id,
    async () => {
      const structured = await runMeteredAiCall(
        req.userId!,
        { operation: "builder.import", entityType: "Resume", entityId: resume.id },
        () => aiProvider.structureResumeImport({ resumeText: text })
      );
      return mergeImportDrafts(rules, groundImportDraft(structured, text));
    },
    async () => ({ ...rules, aiSections: [] as string[] })
  );

  res.json({
    sourceResume: { id: resume.id, name: resume.name },
    sourceText: text,
    draft: response.result.content,
    unplaced: response.result.unplaced,
    warnings: response.result.warnings,
    aiSections: response.result.aiSections,
    source: response.source,
    ...(response.notice ? { notice: `${response.notice} dawn read your resume with its own rules instead.` } : {})
  });
}));

export { router as resumeSourceRouter };
