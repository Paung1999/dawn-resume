import { afterEach, describe, expect, it, vi } from "vitest";

const mockDb = vi.hoisted(() => {
  const tx = {
    analysis: {
      findMany: vi.fn(),
      updateMany: vi.fn()
    },
    analysisJob: {
      updateMany: vi.fn()
    },
    resumeCheck: {
      findMany: vi.fn(),
      updateMany: vi.fn()
    },
    resumeCheckJob: {
      updateMany: vi.fn()
    }
  };

  return {
    tx,
    transaction: vi.fn((callback: (client: object) => Promise<unknown>) => callback(tx))
  };
});

vi.mock("../src/db", () => ({
  prisma: {
    $transaction: mockDb.transaction
  }
}));

import { failInterruptedAiWork } from "../src/modules/aiWork/limits";

afterEach(() => {
  vi.resetAllMocks();
});

describe("interrupted AI work recovery", () => {
  it("marks queued and processing parent/job pairs failed in one transaction", async () => {
    mockDb.tx.analysis.findMany.mockResolvedValue([{ id: "analysis-1" }]);
    mockDb.tx.resumeCheck.findMany.mockResolvedValue([{ id: "resume-check-1" }]);
    mockDb.tx.analysis.updateMany.mockResolvedValue({ count: 1 });
    mockDb.tx.analysisJob.updateMany.mockResolvedValue({ count: 1 });
    mockDb.tx.resumeCheck.updateMany.mockResolvedValue({ count: 1 });
    mockDb.tx.resumeCheckJob.updateMany.mockResolvedValue({ count: 1 });

    await failInterruptedAiWork();

    expect(mockDb.transaction).toHaveBeenCalledTimes(1);
    expect(mockDb.tx.analysis.findMany).toHaveBeenCalledWith({
      where: {
        status: { in: ["QUEUED", "PROCESSING"] },
        job: { is: { status: { in: ["QUEUED", "PROCESSING"] } } }
      },
      select: { id: true }
    });
    expect(mockDb.tx.analysis.updateMany).toHaveBeenCalledWith({
      where: { id: "analysis-1", status: { in: ["QUEUED", "PROCESSING"] } },
      data: { status: "FAILED", errorCode: "WORKER_INTERRUPTED" }
    });
    expect(mockDb.tx.analysisJob.updateMany).toHaveBeenCalledWith({
      where: { analysisId: "analysis-1", status: { in: ["QUEUED", "PROCESSING"] } },
      data: { status: "FAILED", lastError: "WORKER_INTERRUPTED", lockedAt: null }
    });
    expect(mockDb.tx.resumeCheck.findMany).toHaveBeenCalledWith({
      where: {
        status: { in: ["QUEUED", "PROCESSING"] },
        job: { is: { status: { in: ["QUEUED", "PROCESSING"] } } }
      },
      select: { id: true }
    });
    expect(mockDb.tx.resumeCheck.updateMany).toHaveBeenCalledWith({
      where: { id: "resume-check-1", status: { in: ["QUEUED", "PROCESSING"] } },
      data: { status: "FAILED", errorCode: "WORKER_INTERRUPTED" }
    });
    expect(mockDb.tx.resumeCheckJob.updateMany).toHaveBeenCalledWith({
      where: { resumeCheckId: "resume-check-1", status: { in: ["QUEUED", "PROCESSING"] } },
      data: { status: "FAILED", lastError: "WORKER_INTERRUPTED", lockedAt: null }
    });
  });

  it("aborts recovery if a parent/job pair cannot be updated consistently", async () => {
    mockDb.tx.analysis.findMany.mockResolvedValue([{ id: "analysis-1" }]);
    mockDb.tx.analysis.updateMany.mockResolvedValue({ count: 1 });
    mockDb.tx.analysisJob.updateMany.mockResolvedValue({ count: 0 });

    await expect(failInterruptedAiWork()).rejects.toThrow("Could not recover the interrupted analysis job consistently.");
    expect(mockDb.transaction).toHaveBeenCalledTimes(1);
    expect(mockDb.tx.resumeCheck.findMany).not.toHaveBeenCalled();
  });
});
