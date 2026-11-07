import { afterEach, describe, expect, it, vi } from "vitest";
import { env } from "../src/config/env";
import { prisma } from "../src/db";
import { assertAiDailyQuota } from "../src/modules/aiWork/limits";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("AI daily quota", () => {
  it("counts analysis and resume-check records together over the last 24 hours", async () => {
    const analysisCount = Math.floor(env.AI_DAILY_QUOTA / 2);
    const resumeCheckCount = env.AI_DAILY_QUOTA - analysisCount;
    const analyses = vi.spyOn(prisma.analysis, "count").mockResolvedValue(analysisCount);
    const resumeChecks = vi.spyOn(prisma.resumeCheck, "count").mockResolvedValue(resumeCheckCount);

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
    vi.spyOn(prisma.analysis, "count").mockResolvedValue(countPerModel);
    vi.spyOn(prisma.resumeCheck, "count").mockResolvedValue(countPerModel);

    await expect(assertAiDailyQuota("user-1")).resolves.toBeUndefined();
  });
});
