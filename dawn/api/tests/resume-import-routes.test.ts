import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import express from "express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findFirst: vi.fn(),
  structureResumeImport: vi.fn(),
  runMeteredAiCall: vi.fn((_userId: string, _usage: unknown, call: () => Promise<unknown>) => call()),
  readUpload: vi.fn(),
  extractResumeText: vi.fn()
}));

vi.mock("../src/db", () => ({ prisma: { resume: { findFirst: mocks.findFirst } } }));
vi.mock("../src/services/storage/localStorage", async (importOriginal) => ({
  ...await importOriginal<typeof import("../src/services/storage/localStorage")>(),
  readUpload: mocks.readUpload
}));
vi.mock("../src/services/resumeFile/extractor", async (importOriginal) => ({
  ...await importOriginal<typeof import("../src/services/resumeFile/extractor")>(),
  extractResumeText: mocks.extractResumeText
}));
vi.mock("../src/services/ai", () => ({ aiProvider: { structureResumeImport: mocks.structureResumeImport } }));
vi.mock("../src/modules/aiWork/limits", () => ({ runMeteredAiCall: mocks.runMeteredAiCall }));

import { env } from "../src/config/env";
import { errorHandler } from "../src/middleware/errorHandler";
import { requestId } from "../src/middleware/requestId";
import { issueAccessToken } from "../src/services/token";
import { resumeSourceRouter } from "../src/modules/resumeSources/routes";
import { AppError } from "../src/utils/errors";

const originalProvider = env.AI_PROVIDER;
const servers: Server[] = [];

const uploadedResume = {
  id: "upload-1",
  userId: "import-user",
  name: "mya-resume",
  sourceType: "IMPORTED",
  plainText: "Mya Thandar\nmya@example.com\n\nEXPERIENCE\nAccountant | Acme Ltd | 2019 - 2021\n• Prepared payroll for 250 employees."
};

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(async () => {
  env.AI_PROVIDER = originalProvider;
  vi.clearAllMocks();
  vi.restoreAllMocks();
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  })));
});

async function startServer() {
  const app = express();
  app.use(requestId);
  app.use("/v1/resume-sources", resumeSourceRouter);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  servers.push(server);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/resume-sources`;
}

async function preview(baseUrl: string, userId: string, resumeId = "upload-1") {
  return fetch(`${baseUrl}/${resumeId}/builder-import/preview`, {
    method: "POST",
    headers: { authorization: `Bearer ${issueAccessToken(userId)}` }
  });
}

describe("POST /v1/resume-sources/:resumeId/builder-import/preview", () => {
  it("only reads the user's own uploaded resumes", async () => {
    env.AI_PROVIDER = "mock";
    mocks.findFirst.mockResolvedValue(null);
    const response = await preview(await startServer(), "other-user");

    expect(response.status).toBe(404);
    expect(mocks.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "upload-1", userId: "other-user", sourceType: "IMPORTED", archivedAt: null }
    }));
  });

  it("reads a stored PDF again so older uploads use the current reader", async () => {
    env.AI_PROVIDER = "mock";
    mocks.findFirst.mockResolvedValue({ ...uploadedResume, files: [{ format: "PDF", storageKey: "import-user/file.pdf" }] });
    mocks.readUpload.mockResolvedValue(Buffer.from("%PDF"));
    mocks.extractResumeText.mockResolvedValue({ format: "PDF", text: "Mya Thandar\n\nEXPERIENCE\nAuditor | Beta Ltd | 2022 - 2024", pageCount: 1, warnings: [] });
    const body = await (await preview(await startServer(), "import-user")).json();

    expect(mocks.readUpload).toHaveBeenCalledWith("import-user/file.pdf");
    expect(body.sourceText).toBe("Mya Thandar\n\nEXPERIENCE\nAuditor | Beta Ltd | 2022 - 2024");
    expect(body.draft.experience[0]).toMatchObject({ title: "Auditor", employer: "Beta Ltd" });
  });

  it("uses the stored text when the PDF cannot be read again", async () => {
    env.AI_PROVIDER = "mock";
    mocks.findFirst.mockResolvedValue({ ...uploadedResume, files: [{ format: "PDF", storageKey: "import-user/missing.pdf" }] });
    mocks.readUpload.mockRejectedValue(new Error("missing file"));
    const body = await (await preview(await startServer(), "import-user")).json();

    expect(body.sourceText).toBe(uploadedResume.plainText);
    expect(body.draft.experience[0]).toMatchObject({ title: "Accountant", employer: "Acme Ltd" });
  });

  it("reads with dawn's rules when the mock provider is configured, without calling the AI", async () => {
    env.AI_PROVIDER = "mock";
    mocks.findFirst.mockResolvedValue(uploadedResume);
    const response = await preview(await startServer(), "import-user");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.source).toBe("deterministic");
    expect(body.sourceResume).toEqual({ id: "upload-1", name: "mya-resume" });
    expect(body.sourceText).toBe(uploadedResume.plainText);
    expect(body.draft.contact).toMatchObject({ name: "Mya Thandar", email: "mya@example.com" });
    expect(body.draft.experience[0]).toMatchObject({ title: "Accountant", employer: "Acme Ltd", startDate: "2019", endDate: "2021" });
    expect(mocks.structureResumeImport).not.toHaveBeenCalled();
  });

  it("uses grounded AI sections when a real provider is configured", async () => {
    env.AI_PROVIDER = "openai-compatible";
    mocks.findFirst.mockResolvedValue(uploadedResume);
    mocks.structureResumeImport.mockResolvedValue({
      experience: [{ title: "Accountant", employer: "Acme Ltd", startDate: "2019", endDate: "2021", bullets: ["Prepared payroll for 250 employees.", "Led a team of 40."] }]
    });
    const response = await preview(await startServer(), "import-user");
    const body = await response.json();

    expect(body.source).toBe("provider");
    expect(body.aiSections).toEqual(["experience"]);
    expect(body.draft.experience[0].bullets).toEqual(["Prepared payroll for 250 employees."]);
    expect(body.warnings).toContain("dawn left out details the AI suggested that are not written in your file.");
    expect(mocks.runMeteredAiCall).toHaveBeenCalledWith(
      "import-user",
      { operation: "builder.import", entityType: "Resume", entityId: "upload-1" },
      expect.any(Function)
    );
  });

  it("falls back to dawn's rules with a notice when the AI fails", async () => {
    env.AI_PROVIDER = "openai-compatible";
    mocks.findFirst.mockResolvedValue(uploadedResume);
    mocks.structureResumeImport.mockRejectedValue(new AppError(504, "AI_TIMEOUT", "The AI provider took too long to respond."));
    const response = await preview(await startServer(), "import-user");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.source).toBe("deterministic-fallback");
    expect(body.notice).toBe("The AI provider took too long to respond. dawn read your resume with its own rules instead.");
    expect(body.draft.experience[0].title).toBe("Accountant");
  });

  it("passes quota errors through instead of hiding them", async () => {
    env.AI_PROVIDER = "openai-compatible";
    mocks.findFirst.mockResolvedValue(uploadedResume);
    mocks.runMeteredAiCall.mockRejectedValueOnce(new AppError(429, "AI_DAILY_QUOTA_EXCEEDED", "Daily AI limit reached."));
    const response = await preview(await startServer(), "import-user");

    expect(response.status).toBe(429);
  });

  it("limits import previews per user", async () => {
    env.AI_PROVIDER = "mock";
    mocks.findFirst.mockResolvedValue(null);
    const baseUrl = await startServer();
    for (let attempt = 0; attempt < 20; attempt += 1) {
      expect((await preview(baseUrl, "busy-import-user")).status).toBe(404);
    }
    const limited = await preview(baseUrl, "busy-import-user");

    expect(limited.status).toBe(429);
    expect(await limited.json()).toMatchObject({ error: { code: "RESUME_IMPORT_RATE_LIMITED" } });
  });
});
