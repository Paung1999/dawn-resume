import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import mammoth from "mammoth";
import multer from "multer";
import { prisma } from "../../db";
import { env } from "../../config/env";
import { authenticate } from "../../middleware/auth";
import { plainTextFromContent } from "../../services/analysis/scoring";
import { extractResumeText, formatFromFilename } from "../../services/resumeFile/extractor";
import { aiProvider } from "../../services/ai";
import { renderDocx, renderPdf } from "../../services/resumeExport/render";
import { readUpload, removeUpload, saveUpload } from "../../services/storage/localStorage";
import { AppError, asyncHandler } from "../../utils/errors";

const router = Router();
router.use(authenticate);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_BYTES }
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

const resumeInputSchema = z.object({
  name: z.string().trim().min(1).max(160),
  templateKey: z.string().trim().min(1).max(80).default("classic"),
  contentJson: z.record(z.any())
});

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
    where: { userId: req.userId!, archivedAt: null },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true, name: true, sourceType: true, templateKey: true, status: true,
      createdAt: true, updatedAt: true, archivedAt: true
    }
  });
  res.json({ data: resumes });
}));

router.post("/", asyncHandler(async (req, res) => {
  const input = resumeInputSchema.parse(req.body);
  const plainText = plainTextFromContent(input.contentJson).trim();

  const resume = await prisma.$transaction(async (tx) => {
    const created = await tx.resume.create({
      data: {
        userId: req.userId!,
        name: input.name,
        templateKey: input.templateKey,
        contentJson: contentForPrisma(input.contentJson),
        plainText,
        status: "DRAFT"
      }
    });
    await tx.resumeVersion.create({
      data: {
        resumeId: created.id,
        versionNumber: 1,
        contentJson: contentForPrisma(input.contentJson),
        plainText,
        createdBy: req.userId!
      }
    });
    return created;
  });

  res.status(201).json({ resume });
}));

router.post("/uploads", uploadMiddleware, asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError(400, "RESUME_FILE_REQUIRED", "Attach a resume file using the `file` field.");

  const format = formatFromFilename(req.file.originalname);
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
          name: req.file!.originalname.replace(/\.[^.]+$/, "").trim() || "Imported resume",
          sourceType: "IMPORTED",
          templateKey: "classic",
          contentJson: { sourceType: "IMPORTED", sections: {}, extractedText: extracted.text } as Prisma.InputJsonValue,
          plainText: extracted.text,
          status: "ACTIVE",
          files: {
            create: {
              fileName: req.file!.originalname,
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

router.get("/:resumeId", asyncHandler(async (req, res) => {
  const resume = await getOwnedResume(req.userId!, String(req.params.resumeId));
  const versions = await prisma.resumeVersion.findMany({
    where: { resumeId: resume.id },
    orderBy: { versionNumber: "desc" },
    select: { id: true, versionNumber: true, createdAt: true, createdBy: true }
  });
  res.json({ resume, versions });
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
      templateKey: resume.templateKey,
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

router.get("/:resumeId/source-preview", asyncHandler(async (req, res) => {
  const resume = await getOwnedResume(req.userId!, String(req.params.resumeId));
  const file = await prisma.resumeFile.findFirst({ where: { resumeId: resume.id }, orderBy: { createdAt: "desc" } });
  if (!file) throw new AppError(404, "RESUME_FILE_NOT_FOUND", "The resume has no uploaded source file.");
  if (file.format !== "DOCX") throw new AppError(409, "RESUME_VISUAL_PREVIEW_UNAVAILABLE", "Visual source preview is only needed for DOCX uploads.");

  const result = await mammoth.convertToHtml({ buffer: await readUpload(file.storageKey) }, {
    convertImage: mammoth.images.imgElement(async (image) => ({
      src: `data:${image.contentType};base64,${await image.read("base64")}`
    }))
  });
  res.json({ format: file.format, html: result.value, warnings: result.messages.map((message) => message.message) });
}));

async function buildResumeExport(userId: string, resumeId: string, requestedFormat: unknown) {
  const resume = await getOwnedResume(userId, resumeId);
  const parsedFormat = z.enum(["PDF", "DOCX"]).safeParse(String(requestedFormat ?? "").toUpperCase());
  if (!parsedFormat.success) {
    throw new AppError(400, "RESUME_EXPORT_FORMAT_INVALID", "Choose PDF or DOCX as the export format.");
  }

  const format = parsedFormat.data;
  const input = {
    name: resume.name,
    templateKey: resume.templateKey,
    contentJson: resume.contentJson as Record<string, unknown>
  };
  const buffer = format === "PDF" ? await renderPdf(input) : await renderDocx(input);
  const extension = format.toLowerCase();
  const safeName = resume.name.trim().replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "resume";
  const contentType = format === "PDF"
    ? "application/pdf"
    : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

  return { buffer, extension, safeName, contentType };
}

const exportResume = asyncHandler(async (req, res) => {
  const requestedFormat = req.method === "POST" ? req.body?.format : req.query.format;
  const { buffer, extension, safeName, contentType } = await buildResumeExport(
    req.userId!,
    String(req.params.resumeId),
    requestedFormat
  );

  res.setHeader("Content-Type", contentType);
  res.setHeader("Content-Disposition", "attachment; filename=\"" + safeName + "." + extension + "\"");
  res.setHeader("Content-Length", buffer.length);
  res.send(buffer);
});

const exportResumeData = asyncHandler(async (req, res) => {
  const { buffer, extension, safeName, contentType } = await buildResumeExport(
    req.userId!,
    String(req.params.resumeId),
    req.body?.format
  );

  res.json({
    filename: safeName + "." + extension,
    contentType,
    data: buffer.toString("base64")
  });
});

router.post("/:resumeId/export-data", exportResumeData);
router.get("/:resumeId/export", exportResume);
router.post("/:resumeId/export", exportResume);

router.patch("/:resumeId", asyncHandler(async (req, res) => {
  const current = await getOwnedResume(req.userId!, String(req.params.resumeId));
  const input = resumeInputSchema.partial().parse(req.body);
  const contentJson = (input.contentJson ?? current.contentJson) as Record<string, unknown>;
  const plainText = plainTextFromContent(contentJson).trim();

  const resume = await prisma.$transaction(async (tx) => {
    const updated = await tx.resume.update({
      where: { id: current.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.templateKey !== undefined ? { templateKey: input.templateKey } : {}),
        contentJson: contentForPrisma(contentJson),
        plainText,
        status: "ACTIVE"
      }
    });
    const latest = await tx.resumeVersion.findFirst({
      where: { resumeId: current.id },
      orderBy: { versionNumber: "desc" },
      select: { versionNumber: true }
    });
    await tx.resumeVersion.create({
      data: {
        resumeId: current.id,
        versionNumber: (latest?.versionNumber ?? 0) + 1,
        contentJson: contentForPrisma(contentJson),
        plainText,
        createdBy: req.userId!
      }
    });
    return updated;
  });

  res.json({ resume });
}));

router.post("/:resumeId/duplicate", asyncHandler(async (req, res) => {
  const current = await getOwnedResume(req.userId!, String(req.params.resumeId));
  const parsed = z.object({ name: z.string().trim().min(1).max(160).optional() }).parse(req.body ?? {});
  const duplicate = await prisma.$transaction(async (tx) => {
    const created = await tx.resume.create({
      data: {
        userId: req.userId!,
        name: parsed.name ?? (current.name + " copy"),
        templateKey: current.templateKey,
        contentJson: current.contentJson as Prisma.InputJsonValue,
        plainText: current.plainText
      }
    });
    await tx.resumeVersion.create({
      data: {
        resumeId: created.id,
        versionNumber: 1,
        contentJson: current.contentJson as Prisma.InputJsonValue,
        plainText: current.plainText,
        createdBy: req.userId!
      }
    });
    return created;
  });

  res.status(201).json({ resume: duplicate });
}));

router.post("/:resumeId/convert-to-builder", asyncHandler(async (req, res) => {
  const source = await getOwnedResume(req.userId!, String(req.params.resumeId));
  const file = await prisma.resumeFile.findFirst({ where: { resumeId: source.id }, orderBy: { createdAt: "desc" } });
  if (!file) throw new AppError(409, "RESUME_FILE_REQUIRED", "Only an imported resume with a source file can be converted.");

  const input = z.object({ name: z.string().trim().min(1).max(160).optional() }).parse(req.body ?? {});
  const extractedContent = await aiProvider.extractResume(file.extractedText);
  const contentJson = extractedContent as Prisma.InputJsonValue;

  const builderResume = await prisma.$transaction(async (tx) => {
    const created = await tx.resume.create({
      data: {
        userId: req.userId!,
        name: input.name ?? `${source.name} (editable)`,
        sourceType: "BUILDER",
        templateKey: source.templateKey,
        contentJson,
        plainText: plainTextFromContent(extractedContent).trim(),
        status: "DRAFT",
        versions: {
          create: {
            versionNumber: 1,
            contentJson,
            plainText: plainTextFromContent(extractedContent).trim(),
            createdBy: req.userId!
          }
        }
      }
    });
    return created;
  });

  res.status(201).json({ sourceResumeId: source.id, resume: builderResume });
}));

router.get("/:resumeId/versions", asyncHandler(async (req, res) => {
  const resume = await getOwnedResume(req.userId!, String(req.params.resumeId));
  const versions = await prisma.resumeVersion.findMany({
    where: { resumeId: resume.id },
    orderBy: { versionNumber: "desc" }
  });
  res.json({ data: versions });
}));

router.post("/:resumeId/archive", asyncHandler(async (req, res) => {
  const resume = await getOwnedResume(req.userId!, String(req.params.resumeId));
  const updated = await prisma.resume.update({
    where: { id: resume.id },
    data: { status: "ARCHIVED", archivedAt: new Date() }
  });
  res.json({ resume: updated });
}));

router.delete("/:resumeId", asyncHandler(async (req, res) => {
  const resume = await getOwnedResume(req.userId!, String(req.params.resumeId));
  await prisma.resume.delete({ where: { id: resume.id } });
  res.status(204).send();
}));

export { router as resumeRouter };
