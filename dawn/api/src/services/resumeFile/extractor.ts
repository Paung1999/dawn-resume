import mammoth from "mammoth";
import pdfParse from "pdf-parse";
import pLimit from "p-limit";
import { AppError } from "../../utils/errors";
import { assertDocxWithinLimits, DocxLimitError } from "./docxLimits";
import { renderPageInReadingOrder } from "./pdfLayout";

export type ResumeUploadFormat = "PDF" | "DOCX" | "TXT";

export type ExtractedResume = {
  format: ResumeUploadFormat;
  text: string;
  pageCount: number | null;
  warnings: string[];
};

const MAX_CONCURRENT_RESUME_FILE_OPERATIONS = 2;
const resumeFileProcessingLimit = pLimit(MAX_CONCURRENT_RESUME_FILE_OPERATIONS);

export function runWithResumeFileProcessing<T>(operation: () => Promise<T>): Promise<T> {
  return resumeFileProcessingLimit(operation);
}

function normalizeText(value: string) {
  return value
    .replace(/\u0000/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function formatFromFilename(fileName: string): ResumeUploadFormat | null {
  const extension = fileName.toLowerCase().split(".").pop();
  if (extension === "pdf") return "PDF";
  if (extension === "docx") return "DOCX";
  if (extension === "txt") return "TXT";
  return null;
}

async function extractResumeTextUnbounded(
  format: ResumeUploadFormat,
  buffer: Buffer,
  maxPages: number
): Promise<ExtractedResume> {
  if (format === "TXT") {
    const text = normalizeText(buffer.toString("utf8"));
    if (!text) throw new AppError(400, "RESUME_TEXT_EMPTY", "The uploaded text file is empty.");
    return { format, text, pageCount: null, warnings: [] };
  }

  if (format === "PDF") {
    let parsed: pdfParse.Result;
    try {
      parsed = await pdfParse(buffer, { max: maxPages, pagerender: renderPageInReadingOrder });
    } catch {
      throw new AppError(400, "RESUME_PDF_INVALID", "The PDF could not be read.");
    }
    const text = normalizeText(parsed.text);
    if (!text) {
      throw new AppError(400, "RESUME_TEXT_EMPTY", "The PDF does not contain extractable text.");
    }
    if (parsed.numpages > maxPages) {
      throw new AppError(400, "RESUME_TOO_MANY_PAGES", `The resume cannot exceed ${maxPages} pages.`);
    }
    return {
      format,
      text,
      pageCount: parsed.numpages,
      warnings: parsed.numpages > 1 ? ["Multi-page resume detected; verify the page order in preview."] : []
    };
  }

  try {
    assertDocxWithinLimits(buffer);
    const result = await mammoth.extractRawText({ buffer });
    const text = normalizeText(result.value);
    if (!text) throw new AppError(400, "RESUME_TEXT_EMPTY", "The DOCX does not contain extractable text.");
    return {
      format,
      text,
      pageCount: null,
      warnings: result.messages.map((message) => message.message)
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error instanceof DocxLimitError && error.violation === "too-large") {
      throw new AppError(400, "RESUME_DOCX_TOO_LARGE", "The DOCX expands to more content than a resume can contain.");
    }
    throw new AppError(400, "RESUME_DOCX_INVALID", "The DOCX could not be read.");
  }
}

export function extractResumeText(
  format: ResumeUploadFormat,
  buffer: Buffer,
  maxPages: number
): Promise<ExtractedResume> {
  return runWithResumeFileProcessing(() => extractResumeTextUnbounded(format, buffer, maxPages));
}
