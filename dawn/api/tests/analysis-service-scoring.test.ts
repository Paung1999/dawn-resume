import { afterEach, describe, expect, it, vi } from "vitest";

const mockDb = vi.hoisted(() => ({
  analysis: { updateMany: vi.fn(), findUnique: vi.fn() },
  analysisJob: { updateMany: vi.fn() },
  transaction: vi.fn((operations: Promise<unknown>[]) => Promise.all(operations))
}));

vi.mock("../src/db", () => ({
  prisma: {
    analysis: mockDb.analysis,
    analysisJob: mockDb.analysisJob,
    $transaction: mockDb.transaction
  }
}));

vi.mock("../src/services/ai", async () => {
  const { MockResumeAiProvider } = await import("../src/services/ai/mockProvider");
  return { aiProvider: new MockResumeAiProvider() };
});

import { processAnalysis } from "../src/modules/analyses/service";

afterEach(() => {
  vi.resetAllMocks();
});

const sourceText = [
  "Requirements:",
  "- SQL",
  "- Python",
  "Benefits:",
  "- Health insurance"
].join("\n");

describe("analysis processing with scoring v2", () => {
  it("scores the job text with its line breaks so headings are recognized", async () => {
    mockDb.analysis.updateMany.mockResolvedValue({ count: 1 });
    mockDb.analysisJob.updateMany.mockResolvedValue({ count: 1 });
    mockDb.analysis.findUnique.mockResolvedValue({
      id: "analysis-1",
      status: "PROCESSING",
      resumeVersion: { plainText: "EXPERIENCE\nAnalyst\nAutomated 30 weekly reports with SQL.\nSKILLS\nSQL" },
      jobDescription: { sourceText, normalizedText: sourceText.replace(/\s+/g, " ").trim() },
      job: {}
    });

    await processAnalysis("analysis-1");

    const completed = mockDb.analysis.updateMany.mock.calls
      .map(([argument]) => argument)
      .find((argument) => argument.data?.status === "COMPLETED");
    expect(completed).toBeDefined();
    expect(completed.data.scoringVersion).toBe("v2");
    expect(completed.data.missingKeywordsJson).toEqual(["python"]);
    expect(completed.data.proofJson.requirements).toMatchObject([
      { text: "SQL", importance: "required", status: "found" },
      { text: "Python", importance: "required", status: "missing" }
    ]);
    expect(completed.data.aiMetadataJson.keywordImportance).toEqual([
      { term: "sql", importance: "required", matched: true, isSkill: true },
      { term: "python", importance: "required", matched: false, isSkill: true }
    ]);
  });
});
