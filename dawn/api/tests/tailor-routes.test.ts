import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import express from "express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findFirst: vi.fn(),
  suggestKeywordBullets: vi.fn(),
  runMeteredAiCall: vi.fn((_userId: string, _usage: unknown, call: () => Promise<unknown>) => call())
}));

vi.mock("../src/db", () => ({ prisma: { analysis: { findFirst: mocks.findFirst } } }));
vi.mock("../src/services/ai", () => ({ aiProvider: { suggestKeywordBullets: mocks.suggestKeywordBullets } }));
vi.mock("../src/modules/aiWork/limits", () => ({
  assertAiDailyQuota: vi.fn(),
  recordAiUsage: vi.fn(),
  reserveAiWork: vi.fn(),
  MAX_AI_WORK_ATTEMPTS: 3,
  runMeteredAiCall: mocks.runMeteredAiCall
}));
vi.mock("../src/modules/analyses/service", () => ({ processAnalysis: vi.fn() }));

import { env } from "../src/config/env";
import { errorHandler } from "../src/middleware/errorHandler";
import { requestId } from "../src/middleware/requestId";
import { issueAccessToken } from "../src/services/token";
import { analysisRouter } from "../src/modules/analyses/routes";
import { blankResumeContent, defaultResumeLayout } from "../src/modules/resumeBuilder/schema";
import { AppError } from "../src/utils/errors";

const originalProvider = env.AI_PROVIDER;
const servers: Server[] = [];
const bullet = "Reconciled 40 vendor accounts each month in Excel.";

const completedCheck = {
  id: "analysis-1",
  userId: "tailor-user",
  resumeId: "builder-1",
  jobDescriptionId: "job-1",
  status: "COMPLETED",
  createdAt: new Date("2026-11-20T10:00:00Z"),
  completedAt: new Date("2026-11-20T10:00:05Z"),
  matchedKeywordsJson: ["excel"],
  missingKeywordsJson: ["accounts payable", "tableau"],
  aiMetadataJson: { keywordImportance: [
    { term: "accounts payable", importance: "required", matched: false },
    { term: "excel", importance: "required", matched: true },
    { term: "tableau", importance: "preferred", matched: false }
  ] },
  resume: { name: "Mya resume", sourceType: "BUILDER" },
  jobDescription: { title: "Senior Accountant", company: "Acme" },
  resumeVersion: {
    versionNumber: 2,
    contentJson: { ...blankResumeContent, contact: { name: "Mya" }, experience: [{ id: "exp-1", title: "Accountant", bullets: [bullet] }], skills: [{ id: "skills-1", category: "Software", items: ["Excel"] }] },
    layoutJson: defaultResumeLayout
  }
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
  app.use("/v1/analyses", analysisRouter);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  servers.push(server);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/analyses`;
}

async function suggestions(baseUrl: string, userId = "tailor-user") {
  return fetch(`${baseUrl}/analysis-1/tailor/suggestions`, {
    method: "POST",
    headers: { authorization: `Bearer ${issueAccessToken(userId)}` }
  });
}

describe("POST /v1/analyses/:analysisId/tailor/suggestions", () => {
  it("only tailors finished checks of Builder resumes", async () => {
    env.AI_PROVIDER = "mock";
    const baseUrl = await startServer();

    mocks.findFirst.mockResolvedValueOnce({ ...completedCheck, resume: { name: "upload", sourceType: "IMPORTED" } });
    expect((await suggestions(baseUrl)).status).toBe(404);

    mocks.findFirst.mockResolvedValueOnce({ ...completedCheck, status: "PROCESSING" });
    expect((await suggestions(baseUrl)).status).toBe(409);

    mocks.findFirst.mockResolvedValueOnce(null);
    expect((await suggestions(baseUrl, "someone-else")).status).toBe(404);
    expect(mocks.findFirst).toHaveBeenLastCalledWith(expect.objectContaining({ where: { id: "analysis-1", userId: "someone-else" } }));
  });

  it("returns keywords, skill groups, and the checked version without AI when the mock provider is set", async () => {
    env.AI_PROVIDER = "mock";
    mocks.findFirst.mockResolvedValue(completedCheck);
    const body = await (await suggestions(await startServer())).json();

    expect(body.source).toBe("deterministic");
    expect(body.keywords).toEqual([
      { term: "accounts payable", importance: "required" },
      { term: "tableau", importance: "preferred" }
    ]);
    expect(body.skillGroups).toEqual([{ id: "skills-1", category: "Software" }]);
    expect(body.base).toMatchObject({ resumeId: "builder-1", resumeName: "Mya resume", versionNumber: 2, jobTitle: "Senior Accountant", company: "Acme" });
    expect(body.base.content.experience[0].bullets).toEqual([bullet]);
    expect(body.bulletSuggestions).toEqual([]);
    expect(mocks.suggestKeywordBullets).not.toHaveBeenCalled();
  });

  it("returns only grounded rewordings from a real provider and meters the call", async () => {
    env.AI_PROVIDER = "openai-compatible";
    mocks.findFirst.mockResolvedValue(completedCheck);
    mocks.suggestKeywordBullets.mockResolvedValue({ suggestions: [
      { keyword: "accounts payable", ref: "exp-1:0", text: "Reconciled 40 accounts payable vendor accounts each month in Excel." },
      { keyword: "tableau", ref: "exp-1:0", text: "Reconciled 40 vendor accounts each month in Excel and Tableau, saving 10 hours." }
    ] });
    const body = await (await suggestions(await startServer())).json();

    expect(body.source).toBe("provider");
    expect(body.bulletSuggestions).toEqual([{
      keyword: "accounts payable",
      experienceId: "exp-1",
      bulletIndex: 0,
      original: bullet,
      text: "Reconciled 40 accounts payable vendor accounts each month in Excel."
    }]);
    expect(mocks.suggestKeywordBullets).toHaveBeenCalledWith({
      jobTitle: "Senior Accountant",
      keywords: ["accounts payable", "tableau"],
      bullets: [{ ref: "exp-1:0", text: bullet }]
    });
    expect(mocks.runMeteredAiCall).toHaveBeenCalledWith(
      "tailor-user",
      { operation: "builder.tailor", entityType: "Analysis", entityId: "analysis-1" },
      expect.any(Function)
    );
  });

  it("still returns keywords with a notice when the AI fails", async () => {
    env.AI_PROVIDER = "openai-compatible";
    mocks.findFirst.mockResolvedValue(completedCheck);
    mocks.suggestKeywordBullets.mockRejectedValue(new AppError(503, "AI_AUTH_FAILED", "The AI provider credentials were rejected."));
    const response = await suggestions(await startServer());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.source).toBe("deterministic-fallback");
    expect(body.notice).toBe("The AI provider credentials were rejected. You can still add skills you have.");
    expect(body.keywords).toHaveLength(2);
    expect(body.bulletSuggestions).toEqual([]);
  });

  it("limits tailoring requests per user", async () => {
    env.AI_PROVIDER = "mock";
    mocks.findFirst.mockResolvedValue(null);
    const baseUrl = await startServer();
    for (let attempt = 0; attempt < 20; attempt += 1) {
      expect((await suggestions(baseUrl, "busy-tailor-user")).status).toBe(404);
    }
    const limited = await suggestions(baseUrl, "busy-tailor-user");

    expect(limited.status).toBe(429);
    expect(await limited.json()).toMatchObject({ error: { code: "TAILOR_RATE_LIMITED" } });
  });
});
