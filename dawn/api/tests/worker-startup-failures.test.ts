import { afterEach, describe, expect, it, vi } from "vitest";

const mockDb = vi.hoisted(() => ({
  analysis: {
    updateMany: vi.fn(),
    findUnique: vi.fn()
  },
  analysisJob: {
    updateMany: vi.fn()
  },
  resumeCheck: {
    updateMany: vi.fn(),
    findUnique: vi.fn()
  },
  resumeCheckJob: {
    updateMany: vi.fn()
  },
  transaction: vi.fn((operations: Promise<unknown>[]) => Promise.all(operations))
}));

vi.mock("../src/db", () => ({
  prisma: {
    analysis: mockDb.analysis,
    analysisJob: mockDb.analysisJob,
    resumeCheck: mockDb.resumeCheck,
    resumeCheckJob: mockDb.resumeCheckJob,
    $transaction: mockDb.transaction
  }
}));

import { processAnalysis } from "../src/modules/analyses/service";
import { processResumeCheck } from "../src/modules/resumeChecks/service";

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

describe("worker startup failures", () => {
  it("marks an analysis failed when its initial lookup rejects", async () => {
    mockDb.analysis.updateMany.mockResolvedValue({ count: 1 });
    mockDb.analysisJob.updateMany.mockResolvedValue({ count: 1 });
    mockDb.analysis.findUnique.mockRejectedValue(new Error("private database details"));

    await processAnalysis("analysis-1");

    expect(mockDb.analysis.updateMany).toHaveBeenLastCalledWith({
      where: { id: "analysis-1", status: { in: ["QUEUED", "PROCESSING"] } },
      data: { status: "FAILED", errorCode: "ANALYSIS_FAILED" }
    });
    expect(mockDb.analysisJob.updateMany).toHaveBeenLastCalledWith({
      where: { analysisId: "analysis-1", status: { in: ["QUEUED", "PROCESSING"] } },
      data: { status: "FAILED", lastError: "ANALYSIS_FAILED", lockedAt: null }
    });
    expect(JSON.stringify(mockDb.analysis.updateMany.mock.calls)).not.toContain("private database details");
  });

  it("marks a resume check failed when its initial lookup rejects", async () => {
    mockDb.resumeCheck.updateMany.mockResolvedValue({ count: 1 });
    mockDb.resumeCheckJob.updateMany.mockResolvedValue({ count: 1 });
    mockDb.resumeCheck.findUnique.mockRejectedValue(new Error("private database details"));

    await processResumeCheck("resume-check-1");

    expect(mockDb.resumeCheck.updateMany).toHaveBeenLastCalledWith({
      where: { id: "resume-check-1", status: { in: ["QUEUED", "PROCESSING"] } },
      data: { status: "FAILED", errorCode: "RESUME_CHECK_FAILED" }
    });
    expect(mockDb.resumeCheckJob.updateMany).toHaveBeenLastCalledWith({
      where: { resumeCheckId: "resume-check-1", status: { in: ["QUEUED", "PROCESSING"] } },
      data: { status: "FAILED", lastError: "RESUME_CHECK_FAILED", lockedAt: null }
    });
    expect(JSON.stringify(mockDb.resumeCheck.updateMany.mock.calls)).not.toContain("private database details");
  });

  it("marks an analysis failed when its claim update rejects", async () => {
    mockDb.analysis.updateMany
      .mockRejectedValueOnce(new Error("private database details"))
      .mockResolvedValue({ count: 1 });
    mockDb.analysisJob.updateMany.mockResolvedValue({ count: 1 });

    await processAnalysis("analysis-1");

    expect(mockDb.analysis.updateMany).toHaveBeenNthCalledWith(2, {
      where: { id: "analysis-1", status: { in: ["QUEUED", "PROCESSING"] } },
      data: { status: "FAILED", errorCode: "ANALYSIS_FAILED" }
    });
    expect(mockDb.analysis.findUnique).not.toHaveBeenCalled();
  });

  it("marks a resume check failed when its claim update rejects", async () => {
    mockDb.resumeCheck.updateMany
      .mockRejectedValueOnce(new Error("private database details"))
      .mockResolvedValue({ count: 1 });
    mockDb.resumeCheckJob.updateMany.mockResolvedValue({ count: 1 });

    await processResumeCheck("resume-check-1");

    expect(mockDb.resumeCheck.updateMany).toHaveBeenNthCalledWith(2, {
      where: { id: "resume-check-1", status: { in: ["QUEUED", "PROCESSING"] } },
      data: { status: "FAILED", errorCode: "RESUME_CHECK_FAILED" }
    });
    expect(mockDb.resumeCheck.findUnique).not.toHaveBeenCalled();
  });

  it("marks an analysis failed when its job claim update rejects", async () => {
    mockDb.analysis.updateMany.mockResolvedValue({ count: 1 });
    mockDb.analysisJob.updateMany
      .mockRejectedValueOnce(new Error("private database details"))
      .mockResolvedValue({ count: 1 });

    await processAnalysis("analysis-1");

    expect(mockDb.analysis.updateMany).toHaveBeenLastCalledWith({
      where: { id: "analysis-1", status: { in: ["QUEUED", "PROCESSING"] } },
      data: { status: "FAILED", errorCode: "ANALYSIS_FAILED" }
    });
    expect(mockDb.analysis.findUnique).not.toHaveBeenCalled();
  });

  it("marks a resume check failed when its job claim update rejects", async () => {
    mockDb.resumeCheck.updateMany.mockResolvedValue({ count: 1 });
    mockDb.resumeCheckJob.updateMany
      .mockRejectedValueOnce(new Error("private database details"))
      .mockResolvedValue({ count: 1 });

    await processResumeCheck("resume-check-1");

    expect(mockDb.resumeCheck.updateMany).toHaveBeenLastCalledWith({
      where: { id: "resume-check-1", status: { in: ["QUEUED", "PROCESSING"] } },
      data: { status: "FAILED", errorCode: "RESUME_CHECK_FAILED" }
    });
    expect(mockDb.resumeCheck.findUnique).not.toHaveBeenCalled();
  });

  it("logs and swallows an error while marking an analysis failed", async () => {
    mockDb.analysis.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockRejectedValueOnce(new Error("mark failed"));
    mockDb.analysisJob.updateMany.mockResolvedValue({ count: 1 });
    mockDb.analysis.findUnique.mockRejectedValue(new Error("lookup failed"));
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);

    await expect(processAnalysis("analysis-1")).resolves.toBeUndefined();

    expect(log).toHaveBeenCalledWith("Failed to mark analysis as failed", {
      analysisId: "analysis-1",
      error: expect.any(Error)
    });
  });

  it("logs and swallows an error while marking a resume check failed", async () => {
    mockDb.resumeCheck.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockRejectedValueOnce(new Error("mark failed"));
    mockDb.resumeCheckJob.updateMany.mockResolvedValue({ count: 1 });
    mockDb.resumeCheck.findUnique.mockRejectedValue(new Error("lookup failed"));
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);

    await expect(processResumeCheck("resume-check-1")).resolves.toBeUndefined();

    expect(log).toHaveBeenCalledWith("Failed to mark resume check as failed", {
      resumeCheckId: "resume-check-1",
      error: expect.any(Error)
    });
  });
});
