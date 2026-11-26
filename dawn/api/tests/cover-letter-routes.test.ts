import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import express from "express";
import jwt from "jsonwebtoken";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  jobDescription: { findFirst: vi.fn() },
  resume: { findFirst: vi.fn() },
  coverLetter: { findUnique: vi.fn(), findFirst: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn() },
  analysis: { findFirst: vi.fn() },
  user: { findUnique: vi.fn() },
  draftCoverLetter: vi.fn(),
  runMeteredAiCall: vi.fn((_userId: string, _usage: unknown, call: () => Promise<unknown>) => call()),
  renderPdf: vi.fn()
}));

vi.mock("../src/db", () => ({
  prisma: {
    jobDescription: mocks.jobDescription,
    resume: mocks.resume,
    coverLetter: mocks.coverLetter,
    analysis: mocks.analysis,
    user: mocks.user
  }
}));
vi.mock("../src/services/ai", () => ({ aiProvider: { draftCoverLetter: mocks.draftCoverLetter } }));
vi.mock("../src/modules/aiWork/limits", () => ({ runMeteredAiCall: mocks.runMeteredAiCall }));
vi.mock("../src/modules/resumeBuilder/pdf", () => ({ renderBuilderResumePdf: mocks.renderPdf }));

import { env } from "../src/config/env";
import { errorHandler } from "../src/middleware/errorHandler";
import { requestId } from "../src/middleware/requestId";
import { coverLetterRouter } from "../src/modules/coverLetters/routes";
import { blankResumeContent, defaultResumeLayout } from "../src/modules/resumeBuilder/schema";
import { issueAccessToken } from "../src/services/token";
import { AppError } from "../src/utils/errors";

const originalProvider = env.AI_PROVIDER;
const servers: Server[] = [];

const job = { id: "job-1", userId: "user-1", title: "Senior Accountant", company: "Lotus Bank", sourceText: "Requirements: IFRS, SQL", sentResumeId: "builder-1", archivedAt: null };
const resume = {
  id: "builder-1",
  userId: "user-1",
  sourceType: "BUILDER",
  plainText: "Mya Thandar\nSenior Accountant\nGolden Lotus\nReconciled 40 bank accounts each month.\nIFRS",
  contentJson: {
    ...blankResumeContent,
    contact: { name: "Mya Thandar", email: "mya@example.com", city: "Yangon", country: "Myanmar" },
    experience: [{ id: "exp-1", title: "Senior Accountant", employer: "Golden Lotus", bullets: ["Reconciled 40 bank accounts each month."] }]
  },
  layoutJson: { ...defaultResumeLayout, typographyKey: "lora", accentColor: "teal" }
};

beforeEach(() => {
  mocks.jobDescription.findFirst.mockResolvedValue(job);
  mocks.resume.findFirst.mockResolvedValue(resume);
  mocks.analysis.findFirst.mockResolvedValue({ matchedKeywordsJson: ["ifrs"] });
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
  app.use(express.json());
  app.use(requestId);
  app.use("/v1/cover-letters", coverLetterRouter);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  servers.push(server);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/cover-letters`;
}

function call(baseUrl: string, method: string, path: string, body?: unknown, userId = "user-1") {
  return fetch(baseUrl + path, {
    method,
    headers: { authorization: `Bearer ${issueAccessToken(userId)}`, "content-type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
}

describe("cover letter drafts", () => {
  it("uses dawn's template with the mock provider and saves nothing", async () => {
    env.AI_PROVIDER = "mock";
    const body = await (await call(await startServer(), "POST", "/job-1/draft", { resumeId: "builder-1" })).json();

    expect(body.source).toBe("deterministic");
    expect(body.body).toBe([
      "Dear Hiring Manager,",
      "I'm writing to apply for the Senior Accountant role at Lotus Bank.",
      "In my role as Senior Accountant at Golden Lotus, I reconciled 40 bank accounts each month.",
      "My experience includes IFRS.",
      "Thank you for considering my application. I would welcome the chance to discuss how my experience could support Lotus Bank.",
      "Sincerely,\nMya Thandar"
    ].join("\n\n"));
    expect(body.notice).toContain("AI drafting isn't available");
    expect(mocks.draftCoverLetter).not.toHaveBeenCalled();
    expect(mocks.coverLetter.upsert).not.toHaveBeenCalled();
  });

  it("keeps grounded AI sentences, counts removed ones, and meters the call", async () => {
    env.AI_PROVIDER = "openai-compatible";
    mocks.draftCoverLetter.mockResolvedValue({ paragraphs: [
      "I'm applying for the Senior Accountant role at Lotus Bank.",
      "At Golden Lotus I reconciled 40 bank accounts each month. I also mastered SQL.",
      "I'd welcome a conversation about the role."
    ] });
    const body = await (await call(await startServer(), "POST", "/job-1/draft", { resumeId: "builder-1" })).json();

    expect(body.source).toBe("provider");
    expect(body.removedSentences).toBe(1);
    expect(body.body).not.toContain("SQL");
    expect(body.body).toContain("At Golden Lotus I reconciled 40 bank accounts each month.");
    expect(mocks.runMeteredAiCall).toHaveBeenCalledWith("user-1", { operation: "cover-letter.draft", entityType: "JobDescription", entityId: "job-1" }, expect.any(Function));
  });

  it("falls back to the template with a notice when the AI fails", async () => {
    env.AI_PROVIDER = "openai-compatible";
    mocks.draftCoverLetter.mockRejectedValue(new AppError(503, "AI_AUTH_FAILED", "The AI provider credentials were rejected."));
    const body = await (await call(await startServer(), "POST", "/job-1/draft", { resumeId: "builder-1" })).json();

    expect(body.source).toBe("deterministic-fallback");
    expect(body.notice).toBe("The AI provider credentials were rejected. dawn started from a template with your real details instead.");
    expect(body.body).toContain("I'm writing to apply for the Senior Accountant role at Lotus Bank.");
  });

  it("rejects another user's job or resume, and limits drafts per user", async () => {
    env.AI_PROVIDER = "mock";
    const baseUrl = await startServer();
    mocks.jobDescription.findFirst.mockResolvedValueOnce(null);
    expect((await call(baseUrl, "POST", "/job-1/draft", { resumeId: "builder-1" })).status).toBe(404);
    mocks.resume.findFirst.mockResolvedValueOnce(null);
    expect((await call(baseUrl, "POST", "/job-1/draft", { resumeId: "someone-elses" })).status).toBe(404);

    for (let attempt = 0; attempt < 20; attempt += 1) await call(baseUrl, "POST", "/job-1/draft", { resumeId: "builder-1" }, "busy-user");
    const limited = await call(baseUrl, "POST", "/job-1/draft", { resumeId: "builder-1" }, "busy-user");
    expect(limited.status).toBe(429);
  });
});

describe("saving, reading, and deleting a letter", () => {
  it("suggests the resume sent for the application when there is no letter yet", async () => {
    mocks.coverLetter.findUnique.mockResolvedValue(null);
    const body = await (await call(await startServer(), "GET", "/job-1")).json();

    expect(body).toMatchObject({ letter: null, job: { id: "job-1", title: "Senior Accountant", company: "Lotus Bank" }, suggestedResumeId: "builder-1" });
  });

  it("upserts the letter, checks the resume, and enforces the length limit", async () => {
    mocks.coverLetter.upsert.mockResolvedValue({ id: "letter-1", body: "Dear Hiring Manager,", resumeId: "builder-1" });
    const baseUrl = await startServer();

    expect((await call(baseUrl, "PUT", "/job-1", { resumeId: "builder-1", body: "  Dear Hiring Manager,  " })).status).toBe(200);
    expect(mocks.coverLetter.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { jobDescriptionId: "job-1" },
      create: { userId: "user-1", jobDescriptionId: "job-1", body: "Dear Hiring Manager,", resumeId: "builder-1" },
      update: { body: "Dear Hiring Manager,", resumeId: "builder-1" }
    }));
    expect((await call(baseUrl, "PUT", "/job-1", { body: "x".repeat(8001) })).status).toBe(400);
    expect((await call(baseUrl, "PUT", "/job-1", { body: "   " })).status).toBe(400);
  });

  it("deletes only the user's letter", async () => {
    const response = await call(await startServer(), "DELETE", "/job-1");

    expect(response.status).toBe(204);
    expect(mocks.coverLetter.deleteMany).toHaveBeenCalledWith({ where: { jobDescriptionId: "job-1", userId: "user-1" } });
  });
});

describe("cover letter PDF", () => {
  it("renders the print page with a short-lived cover-letter token", async () => {
    mocks.coverLetter.findUnique.mockResolvedValue({ id: "letter-1" });
    mocks.renderPdf.mockResolvedValue(new Uint8Array([37, 80, 68, 70]));
    const response = await call(await startServer(), "POST", "/job-1/export/pdf");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    const printUrl = new URL(mocks.renderPdf.mock.calls[0][0]);
    expect(printUrl.pathname).toBe("/print/cover-letter/job-1");
    expect(jwt.verify(printUrl.searchParams.get("token")!, env.JWT_ACCESS_SECRET, { audience: "cover-letter-print" })).toMatchObject({ sub: "user-1", jobId: "job-1" });
  });

  it("needs a saved letter before exporting", async () => {
    mocks.coverLetter.findUnique.mockResolvedValue(null);
    expect((await call(await startServer(), "POST", "/job-1/export/pdf")).status).toBe(404);
    expect(mocks.renderPdf).not.toHaveBeenCalled();
  });

  it("serves print data only for a valid cover-letter token, with the resume's look", async () => {
    mocks.coverLetter.findFirst.mockResolvedValue({ body: "Dear Hiring Manager,", updatedAt: new Date("2026-11-26"), resume, jobDescription: { title: "Senior Accountant", company: "Lotus Bank" }, user: { name: "Mya" } });
    const baseUrl = await startServer();
    const good = jwt.sign({ sub: "user-1", type: "cover-letter-print", jobId: "job-1" }, env.JWT_ACCESS_SECRET, { expiresIn: "2m", audience: "cover-letter-print" });
    const resumeToken = jwt.sign({ sub: "user-1", type: "resume-print", resumeId: "job-1" }, env.JWT_ACCESS_SECRET, { expiresIn: "2m", audience: "resume-print" });

    const ok = await fetch(`${baseUrl}/job-1/print-data?token=${encodeURIComponent(good)}`);
    expect(ok.status).toBe(200);
    expect((await ok.json()).sender).toEqual({ name: "Mya Thandar", contactLine: "Yangon, Myanmar · mya@example.com", typographyKey: "lora", accentColor: "teal" });
    expect((await fetch(`${baseUrl}/job-1/print-data?token=${encodeURIComponent(resumeToken)}`)).status).toBe(401);
    expect((await fetch(`${baseUrl}/job-2/print-data?token=${encodeURIComponent(good)}`)).status).toBe(401);
  });
});
