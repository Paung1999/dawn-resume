import { parseDateInput } from "./applications";
import { formatBytes, isSupportedResumeFile, joinWords, uploadMimeType } from "./format";

describe("uploads", () => {
  it("sends the MIME type that matches the file extension", () => {
    expect(uploadMimeType("Resume.PDF")).toBe("application/pdf");
    expect(uploadMimeType("cv.docx")).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    expect(uploadMimeType("notes.txt")).toBe("text/plain");
    expect(isSupportedResumeFile("photo.jpg")).toBe(false);
  });

  it("formats file sizes", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2 KB");
    expect(formatBytes(1.5 * 1024 * 1024)).toBe("1.5 MB");
  });
});

it("joins words for a sentence", () => {
  expect(joinWords(["awards"])).toBe("awards");
  expect(joinWords(["projects", "awards"])).toBe("projects and awards");
  expect(joinWords(["projects", "awards", "languages"])).toBe("projects, awards, and languages");
});

describe("parseDateInput", () => {
  it("accepts real dates only", () => {
    expect(parseDateInput("2026-12-31")).toBe("2026-12-31");
    expect(parseDateInput("2026-02-30")).toBeNull();
    expect(parseDateInput("31/12/2026")).toBeNull();
  });
});
