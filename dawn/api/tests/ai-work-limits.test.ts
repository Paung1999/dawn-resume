import { afterEach, describe, expect, it, vi } from "vitest";
import { env } from "../src/config/env";
import { prisma } from "../src/db";
import { AI_USAGE_ACTION, assertAiDailyQuota, runMeteredAiCall } from "../src/modules/aiWork/limits";

const originalProvider = env.AI_PROVIDER;

afterEach(() => {
  env.AI_PROVIDER = originalProvider;
  vi.restoreAllMocks();
});

const usage = { operation: "job.extract", entityType: "JobDescription", entityId: "job-1" };

function mockQuotaCounts(analysisCount: number, resumeCheckCount: number, usageCount: number) {
  return {
    analyses: vi.spyOn(prisma.analysis, "count").mockResolvedValue(analysisCount),
    resumeChecks: vi.spyOn(prisma.resumeCheck, "count").mockResolvedValue(resumeCheckCount),
    usageEvents: vi.spyOn(prisma.auditEvent, "count").mockResolvedValue(usageCount)
  };
}

describe("AI daily quota", () => {
  it("counts analysis and resume-check records together over the last 24 hours", async () => {
    const analysisCount = Math.floor(env.AI_DAILY_QUOTA / 2);
    const resumeCheckCount = env.AI_DAILY_QUOTA - analysisCount;
    const { analyses, resumeChecks } = mockQuotaCounts(analysisCount, resumeCheckCount, 0);

    await expect(assertAiDailyQuota("user-1")).rejects.toMatchObject({
      statusCode: 429,
      code: "AI_DAILY_QUOTA_EXCEEDED"
    });

    expect(analyses).toHaveBeenCalledWith({
      where: { userId: "user-1", createdAt: { gte: expect.any(Date) } }
    });
    expect(resumeChecks).toHaveBeenCalledWith({
      where: { userId: "user-1", createdAt: { gte: expect.any(Date) } }
    });
  });

  it("allows requests below the combined quota", async () => {
    const countPerModel = Math.floor((env.AI_DAILY_QUOTA - 1) / 2);
    mockQuotaCounts(countPerModel, countPerModel, 0);

    await expect(assertAiDailyQuota("user-1")).resolves.toBeUndefined();
  });

  it("counts recorded direct AI usage toward the same quota", async () => {
    const { usageEvents } = mockQuotaCounts(0, 0, env.AI_DAILY_QUOTA);

    await expect(assertAiDailyQuota("user-1")).rejects.toMatchObject({ code: "AI_DAILY_QUOTA_EXCEEDED" });
    expect(usageEvents).toHaveBeenCalledWith({
      where: { userId: "user-1", action: AI_USAGE_ACTION, createdAt: { gte: expect.any(Date) } }
    });
  });
});

describe("metered AI calls", () => {
  it("does not meter the free local mock provider", async () => {
    env.AI_PROVIDER = "mock";
    const create = vi.spyOn(prisma.auditEvent, "create");
    const call = vi.fn().mockResolvedValue("result");

    await expect(runMeteredAiCall("user-1", usage, call)).resolves.toBe("result");
    expect(call).toHaveBeenCalledTimes(1);
    expect(create).not.toHaveBeenCalled();
  });

  it("refuses a paid provider call once the daily quota is used up", async () => {
    env.AI_PROVIDER = "openai-compatible";
    mockQuotaCounts(env.AI_DAILY_QUOTA, 0, 0);
    const create = vi.spyOn(prisma.auditEvent, "create");
    const call = vi.fn();

    await expect(runMeteredAiCall("user-1", usage, call)).rejects.toMatchObject({
      statusCode: 429,
      code: "AI_DAILY_QUOTA_EXCEEDED"
    });
    expect(call).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it("records each paid provider call against the user's quota", async () => {
    env.AI_PROVIDER = "openai-compatible";
    mockQuotaCounts(0, 0, 0);
    const create = vi.spyOn(prisma.auditEvent, "create").mockResolvedValue({} as never);
    const call = vi.fn().mockResolvedValue("result");

    await expect(runMeteredAiCall("user-1", usage, call)).resolves.toBe("result");
    expect(call).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith({
      data: {
        userId: "user-1",
        action: AI_USAGE_ACTION,
        entityType: "JobDescription",
        entityId: "job-1",
        metadataJson: { operation: "job.extract", provider: "openai-compatible" }
      }
    });
  });
});
