import { describe, expect, it } from "vitest";
import { extractResumeText, formatFromFilename } from "../src/services/resumeFile/extractor";

describe("resume file extraction", () => {
  it("detects supported formats from filenames", () => {
    expect(formatFromFilename("resume.pdf")).toBe("PDF");
    expect(formatFromFilename("resume.DOCX")).toBe("DOCX");
    expect(formatFromFilename("resume.txt")).toBe("TXT");
    expect(formatFromFilename("resume.png")).toBeNull();
  });

  it("extracts and normalizes text resumes", async () => {
    const result = await extractResumeText("TXT", Buffer.from("Dawn\r\n\r\nEngineer\n"), 10);
    expect(result.text).toBe("Dawn\n\nEngineer");
    expect(result.pageCount).toBeNull();
    expect(result.warnings).toEqual([]);
  });

  it("rejects empty text resumes", async () => {
    await expect(extractResumeText("TXT", Buffer.from("   "), 10)).rejects.toMatchObject({
      code: "RESUME_TEXT_EMPTY"
    });
  });
});
