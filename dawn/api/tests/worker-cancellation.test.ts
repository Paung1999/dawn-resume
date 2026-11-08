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
  }
}));

vi.mock("../src/db", () => ({
  prisma: mockDb
}));

import { processAnalysis } from "../src/modules/analyses/service";
import { processResumeCheck } from "../src/modules/resumeChecks/service";

afterEach(() => {
  vi.resetAllMocks();
});

describe("worker cancellation claims", () => {
  it("skips analysis work when its queued claim no longer matches", async () => {
    mockDb.analysis.updateMany.mockResolvedValue({ count: 0 });

    await processAnalysis("analysis-1");

    expect(mockDb.analysis.updateMany).toHaveBeenCalledWith({
      where: { id: "analysis-1", status: "QUEUED" },
      data: {
        status: "PROCESSING",
        startedAt: expect.any(Date),
        errorCode: null
      }
    });
    expect(mockDb.analysis.findUnique).not.toHaveBeenCalled();
    expect(mockDb.analysisJob.updateMany).not.toHaveBeenCalled();
  });

  it("skips resume-check work when its queued claim no longer matches", async () => {
    mockDb.resumeCheck.updateMany.mockResolvedValue({ count: 0 });

    await processResumeCheck("resume-check-1");

    expect(mockDb.resumeCheck.updateMany).toHaveBeenCalledWith({
      where: { id: "resume-check-1", status: "QUEUED" },
      data: {
        status: "PROCESSING",
        startedAt: expect.any(Date),
        errorCode: null
      }
    });
    expect(mockDb.resumeCheck.findUnique).not.toHaveBeenCalled();
    expect(mockDb.resumeCheckJob.updateMany).not.toHaveBeenCalled();
  });
});
