import pLimit from "p-limit";
import { env } from "../../config/env";
import { prisma } from "../../db";
import { AppError } from "../../utils/errors";

const aiWorkLimit = pLimit(env.AI_WORK_CONCURRENCY);
const DAILY_WINDOW_MS = 24 * 60 * 60 * 1000;
const interruptedStatuses: Array<"QUEUED" | "PROCESSING"> = ["QUEUED", "PROCESSING"];
const interruptedWorkCode = "WORKER_INTERRUPTED";

export async function failInterruptedAiWork() {
  return prisma.$transaction(async (tx) => {
    const interruptedAnalyses = await tx.analysis.findMany({
      where: {
        status: { in: interruptedStatuses },
        job: { is: { status: { in: interruptedStatuses } } }
      },
      select: { id: true }
    });

    for (const { id } of interruptedAnalyses) {
      const analysis = await tx.analysis.updateMany({
        where: { id, status: { in: interruptedStatuses } },
        data: { status: "FAILED", errorCode: interruptedWorkCode }
      });
      if (analysis.count !== 1) continue;

      const job = await tx.analysisJob.updateMany({
        where: { analysisId: id, status: { in: interruptedStatuses } },
        data: { status: "FAILED", lastError: interruptedWorkCode, lockedAt: null }
      });
      if (job.count !== 1) {
        throw new Error("Could not recover the interrupted analysis job consistently.");
      }
    }

    const interruptedResumeChecks = await tx.resumeCheck.findMany({
      where: {
        status: { in: interruptedStatuses },
        job: { is: { status: { in: interruptedStatuses } } }
      },
      select: { id: true }
    });

    for (const { id } of interruptedResumeChecks) {
      const resumeCheck = await tx.resumeCheck.updateMany({
        where: { id, status: { in: interruptedStatuses } },
        data: { status: "FAILED", errorCode: interruptedWorkCode }
      });
      if (resumeCheck.count !== 1) continue;

      const job = await tx.resumeCheckJob.updateMany({
        where: { resumeCheckId: id, status: { in: interruptedStatuses } },
        data: { status: "FAILED", lastError: interruptedWorkCode, lockedAt: null }
      });
      if (job.count !== 1) {
        throw new Error("Could not recover the interrupted resume-check job consistently.");
      }
    }
  });
}

/** Audit action recorded for every AI provider call that is not represented by a new analysis or resume-check row. */
export const AI_USAGE_ACTION = "ai.usage";
/** Maximum processing attempts (initial run plus retries) for one analysis or resume check. */
export const MAX_AI_WORK_ATTEMPTS = 3;

export type AiUsage = {
  /** What triggered the provider call, e.g. "job.extract" or "analysis.retry". */
  operation: string;
  entityType: string;
  entityId: string;
};

type AuditEventClient = Pick<typeof prisma, "auditEvent">;

export async function assertAiDailyQuota(userId: string) {
  const createdAfter = new Date(Date.now() - DAILY_WINDOW_MS);
  const [analysisCount, resumeCheckCount, usageCount] = await Promise.all([
    prisma.analysis.count({ where: { userId, createdAt: { gte: createdAfter } } }),
    prisma.resumeCheck.count({ where: { userId, createdAt: { gte: createdAfter } } }),
    prisma.auditEvent.count({ where: { userId, action: AI_USAGE_ACTION, createdAt: { gte: createdAfter } } })
  ]);

  if (analysisCount + resumeCheckCount + usageCount >= env.AI_DAILY_QUOTA) {
    throw new AppError(429, "AI_DAILY_QUOTA_EXCEEDED", "The daily AI request limit has been reached. Try again later.");
  }
}

/** Records one unit of AI usage against the user's daily quota. */
export async function recordAiUsage(userId: string, usage: AiUsage, client: AuditEventClient = prisma) {
  await client.auditEvent.create({
    data: {
      userId,
      action: AI_USAGE_ACTION,
      entityType: usage.entityType,
      entityId: usage.entityId,
      metadataJson: { operation: usage.operation, provider: env.AI_PROVIDER }
    }
  });
}

/**
 * Runs a synchronous AI provider call on behalf of a user. When a real provider is configured the call is
 * charged against the daily quota and runs inside the shared AI concurrency limit, so routes that call the
 * provider directly cannot bypass the limits applied to analyses and resume checks. The local mock provider
 * costs nothing and is not metered.
 */
export async function runMeteredAiCall<T>(userId: string, usage: AiUsage, call: () => Promise<T>): Promise<T> {
  if (env.AI_PROVIDER === "mock") return call();

  await assertAiDailyQuota(userId);
  if (
    aiWorkLimit.activeCount >= env.AI_WORK_CONCURRENCY
    && aiWorkLimit.pendingCount >= env.AI_WORK_MAX_QUEUE
  ) {
    throw new AppError(503, "AI_QUEUE_FULL", "AI processing is temporarily busy. Please try again shortly.");
  }
  await recordAiUsage(userId, usage);
  return aiWorkLimit(call);
}

export type AiWorkReservation = {
  start(work: () => Promise<unknown>): void;
  cancel(): void;
};

export function reserveAiWork(): AiWorkReservation {
  if (
    aiWorkLimit.activeCount >= env.AI_WORK_CONCURRENCY
    && aiWorkLimit.pendingCount >= env.AI_WORK_MAX_QUEUE
  ) {
    throw new AppError(503, "AI_QUEUE_FULL", "AI processing is temporarily busy. Please try again shortly.");
  }

  let work: (() => Promise<unknown>) | undefined;
  let isSettled = false;
  let releaseReservation!: () => void;
  const reservationReady = new Promise<void>((resolve) => {
    releaseReservation = resolve;
  });

  const scheduled = aiWorkLimit(async () => {
    await reservationReady;
    if (work) await work();
  });
  void scheduled.catch((error: unknown) => {
    console.error("Queued AI work failed", error);
  });

  return {
    start(nextWork) {
      if (isSettled) throw new Error("AI work reservation has already been settled.");
      work = nextWork;
      isSettled = true;
      releaseReservation();
    },
    cancel() {
      if (isSettled) return;
      isSettled = true;
      releaseReservation();
    }
  };
}
