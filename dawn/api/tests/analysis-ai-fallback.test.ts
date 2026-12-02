import { afterEach, describe, expect, it, vi } from "vitest";

const mockDb = vi.hoisted(() => ({
  analysis: { updateMany: vi.fn(), findUnique: vi.fn() },
  analysisJob: { updateMany: vi.fn() },
  transaction: vi.fn((operations: Promise<unknown>[]) => Promise.all(operations))
}));
const provider = vi.hoisted(() => ({ analyzeResume: vi.fn() }));

vi.mock("../src/db", () => ({
  prisma: {
    analysis: mockDb.analysis,
    analysisJob: mockDb.analysisJob,
    $transaction: mockDb.transaction
  }
}));

// A real (non-mock) provider is configured, so the AI is called and its failures are handled.
vi.mock("../src/config/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/config/env")>();
  return { env: { ...actual.env, AI_PROVIDER: "openai-compatible" } };
});

vi.mock("../src/services/ai", () => ({ aiProvider: provider }));

import { processAnalysis } from "../src/modules/analyses/service";
import { AppError } from "../src/utils/errors";

afterEach(() => {
  vi.resetAllMocks();
});

const jobText = ["Requirements:", "- SQL", "- Python"].join("\n");

function queueAnalysis() {
  mockDb.analysis.updateMany.mockResolvedValue({ count: 1 });
  mockDb.analysisJob.updateMany.mockResolvedValue({ count: 1 });
  mockDb.analysis.findUnique.mockResolvedValue({
    id: "analysis-1",
    status: "PROCESSING",
    resumeVersion: { plainText: "EXPERIENCE\nAnalyst\nAutomated 30 weekly reports with SQL.\nSKILLS\nSQL" },
    jobDescription: { sourceText: jobText, normalizedText: jobText.replace(/\s+/g, " ") },
    job: {}
  });
}

function savedUpdate(status: string) {
  return mockDb.analysis.updateMany.mock.calls
    .map(([argument]) => argument)
    .find((argument) => argument.data?.status === status);
}

describe("ATS check when the AI provider fails", () => {
  it("completes with the rule-based score instead of failing", async () => {
    queueAnalysis();
    provider.analyzeResume.mockRejectedValue(new AppError(504, "AI_TIMEOUT", "The AI provider took too long to respond."));

    await processAnalysis("analysis-1");

    expect(savedUpdate("FAILED")).toBeUndefined();
    const completed = savedUpdate("COMPLETED");
    expect(completed).toBeDefined();
    const metadata = completed.data.aiMetadataJson;
    expect(completed.data.overallScore).toBe(metadata.deterministicScore);
    expect(completed.data.scoreBreakdownJson).toEqual(metadata.deterministicBreakdown);
    expect(completed.data.missingKeywordsJson).toEqual(["python"]);
    expect(metadata).toMatchObject({
      scoringMode: "deterministic",
      aiSource: "deterministic-fallback",
      aiFallbackReason: "The AI provider took too long to respond."
    });
  });

  it("completes when the provider fails with an unexpected error", async () => {
    queueAnalysis();
    provider.analyzeResume.mockRejectedValue(new Error("socket hang up"));

    await processAnalysis("analysis-1");

    expect(savedUpdate("COMPLETED")?.data.aiMetadataJson.aiSource).toBe("deterministic-fallback");
  });

  it("still fails the check on a client error from the provider", async () => {
    queueAnalysis();
    provider.analyzeResume.mockRejectedValue(new AppError(429, "AI_DAILY_LIMIT", "Daily AI limit reached."));

    await processAnalysis("analysis-1");

    expect(savedUpdate("COMPLETED")).toBeUndefined();
    expect(savedUpdate("FAILED")?.data.errorCode).toBe("AI_DAILY_LIMIT");
  });

  it("records an AI-scored check as such", async () => {
    queueAnalysis();
    provider.analyzeResume.mockResolvedValue({
      score: 80,
      summary: "Good match.",
      matchedKeywords: ["sql"],
      missingKeywords: ["python"],
      breakdown: { keywordAlignment: 80, skillsEvidence: 80, achievementsClarity: 80, structureReadability: 80, jobCoverage: 80 },
      recommendations: []
    });

    await processAnalysis("analysis-1");

    const metadata = savedUpdate("COMPLETED").data.aiMetadataJson;
    expect(metadata).toMatchObject({ scoringMode: "deterministic-plus-ai", aiSource: "provider" });
    expect(metadata.aiFallbackReason).toBeUndefined();
  });
});
