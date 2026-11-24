import type { AddressInfo } from "node:net";
import express from "express";
import type { Server } from "node:http";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockDb = vi.hoisted(() => {
  const state = {
    analysisStatus: "FAILED",
    jobStatus: "FAILED",
    failNextJobUpdate: false
  };

  const analysis = {
    findFirst: vi.fn(),
    updateMany: vi.fn(async (args: { where: { status: string }; data: { status: string } }) => {
      if (state.analysisStatus !== args.where.status) return { count: 0 };
      state.analysisStatus = args.data.status;
      return { count: 1 };
    })
  };
  const analysisJob = {
    updateMany: vi.fn(async (args: { where: { status: string }; data: { status: string } }) => {
      if (state.failNextJobUpdate) {
        state.failNextJobUpdate = false;
        throw new Error("database update failed");
      }
      if (state.jobStatus !== args.where.status) return { count: 0 };
      state.jobStatus = args.data.status;
      return { count: 1 };
    })
  };

  const transaction = vi.fn(async (callback: (client: object) => Promise<unknown>) => {
    const previousStatuses = { ...state };
    try {
      return await callback({ analysis, analysisJob });
    } catch (error) {
      state.analysisStatus = previousStatuses.analysisStatus;
      state.jobStatus = previousStatuses.jobStatus;
      throw error;
    }
  });

  return {
    state,
    analysis,
    analysisJob,
    transaction,
    reservation: { start: vi.fn(), cancel: vi.fn() },
    reserveAiWork: vi.fn(() => ({ start: vi.fn(), cancel: vi.fn() })),
    assertAiDailyQuota: vi.fn(),
    recordAiUsage: vi.fn()
  };
});

vi.mock("../src/db", () => ({
  prisma: {
    analysis: mockDb.analysis,
    analysisJob: mockDb.analysisJob,
    $transaction: mockDb.transaction
  }
}));

vi.mock("../src/middleware/auth", () => ({
  authenticate: (req: { userId?: string }, _res: object, next: () => void) => {
    req.userId = "user-1";
    next();
  }
}));

vi.mock("../src/modules/aiWork/limits", () => ({
  assertAiDailyQuota: mockDb.assertAiDailyQuota,
  reserveAiWork: mockDb.reserveAiWork,
  recordAiUsage: mockDb.recordAiUsage,
  MAX_AI_WORK_ATTEMPTS: 3
}));

vi.mock("../src/modules/analyses/service", () => ({
  processAnalysis: vi.fn()
}));

import { errorHandler } from "../src/middleware/errorHandler";
import { requestId } from "../src/middleware/requestId";
import { analysisRouter } from "../src/modules/analyses/routes";

const servers: Server[] = [];

beforeEach(() => {
  mockDb.state.analysisStatus = "FAILED";
  mockDb.state.jobStatus = "FAILED";
  mockDb.state.failNextJobUpdate = false;
  mockDb.analysis.findFirst.mockResolvedValue({
    id: "analysis-1",
    userId: "user-1",
    status: "FAILED"
  });
  mockDb.reserveAiWork.mockReturnValue(mockDb.reservation);
});

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  })));
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

async function startAnalysisServer() {
  const app = express();
  app.use(requestId);
  app.use("/v1/analyses", analysisRouter);
  app.use(errorHandler);

  const server = app.listen(0, "127.0.0.1");
  servers.push(server);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address() as AddressInfo;
  return `http://127.0.0.1:${address.port}/v1/analyses`;
}

describe("analysis retry atomicity", () => {
  it("rolls back the parent update and releases its reservation if the job update fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mockDb.state.failNextJobUpdate = true;
    const baseUrl = await startAnalysisServer();

    const response = await fetch(`${baseUrl}/analysis-1/retry`, { method: "POST" });
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error.code).toBe("INTERNAL_SERVER_ERROR");
    expect(mockDb.transaction).toHaveBeenCalledTimes(1);
    expect(mockDb.analysis.updateMany).toHaveBeenCalledWith({
      where: { id: "analysis-1", status: "FAILED" },
      data: { status: "QUEUED", errorCode: null }
    });
    expect(mockDb.analysisJob.updateMany).toHaveBeenCalledWith({
      where: { analysisId: "analysis-1", status: "FAILED", attempts: { lt: 3 } },
      data: {
        status: "QUEUED",
        lastError: null,
        availableAt: expect.any(Date),
        lockedAt: null
      }
    });
    expect(mockDb.state).toMatchObject({ analysisStatus: "FAILED", jobStatus: "FAILED" });
    expect(mockDb.reservation.cancel).toHaveBeenCalledTimes(1);
    expect(mockDb.reservation.start).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalled();
  });

  it("only retries a record that is still failed when the transaction claims it", async () => {
    mockDb.state.analysisStatus = "QUEUED";
    const baseUrl = await startAnalysisServer();

    const response = await fetch(`${baseUrl}/analysis-1/retry`, { method: "POST" });
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error.code).toBe("ANALYSIS_NOT_RETRYABLE");
    expect(mockDb.analysis.updateMany).toHaveBeenCalledWith({
      where: { id: "analysis-1", status: "FAILED" },
      data: { status: "QUEUED", errorCode: null }
    });
    expect(mockDb.analysisJob.updateMany).not.toHaveBeenCalled();
    expect(mockDb.reservation.cancel).toHaveBeenCalledTimes(1);
    expect(mockDb.reservation.start).not.toHaveBeenCalled();
  });

  it("refuses a retry when the user's daily AI quota is exhausted", async () => {
    const { AppError } = await import("../src/utils/errors");
    mockDb.assertAiDailyQuota.mockRejectedValueOnce(new AppError(429, "AI_DAILY_QUOTA_EXCEEDED", "limit"));
    const baseUrl = await startAnalysisServer();

    const response = await fetch(`${baseUrl}/analysis-1/retry`, { method: "POST" });
    const body = await response.json();

    expect(response.status).toBe(429);
    expect(body.error.code).toBe("AI_DAILY_QUOTA_EXCEEDED");
    expect(mockDb.assertAiDailyQuota).toHaveBeenCalledWith("user-1");
    expect(mockDb.transaction).not.toHaveBeenCalled();
    expect(mockDb.reserveAiWork).not.toHaveBeenCalled();
  });

  it("refuses a retry once the job has used all of its attempts", async () => {
    mockDb.analysisJob.updateMany.mockResolvedValueOnce({ count: 0 });
    const baseUrl = await startAnalysisServer();

    const response = await fetch(`${baseUrl}/analysis-1/retry`, { method: "POST" });
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error.code).toBe("ANALYSIS_NOT_RETRYABLE");
    expect(mockDb.state.analysisStatus).toBe("FAILED");
    expect(mockDb.recordAiUsage).not.toHaveBeenCalled();
    expect(mockDb.reservation.start).not.toHaveBeenCalled();
  });

  it("starts the reserved work only after the retry transaction succeeds", async () => {
    const baseUrl = await startAnalysisServer();

    const response = await fetch(`${baseUrl}/analysis-1/retry`, { method: "POST" });
    const body = await response.json();

    expect(response.status).toBe(202);
    expect(body).toEqual({ analysisId: "analysis-1", status: "QUEUED" });
    expect(mockDb.state).toMatchObject({ analysisStatus: "QUEUED", jobStatus: "QUEUED" });
    expect(mockDb.assertAiDailyQuota).toHaveBeenCalledWith("user-1");
    expect(mockDb.recordAiUsage).toHaveBeenCalledWith(
      "user-1",
      { operation: "analysis.retry", entityType: "Analysis", entityId: "analysis-1" },
      expect.anything()
    );
    expect(mockDb.reservation.start).toHaveBeenCalledTimes(1);
    expect(mockDb.reservation.cancel).not.toHaveBeenCalled();
  });
});
