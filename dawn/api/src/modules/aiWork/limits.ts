import pLimit from "p-limit";
import { env } from "../../config/env";
import { prisma } from "../../db";
import { AppError } from "../../utils/errors";

const aiWorkLimit = pLimit(env.AI_WORK_CONCURRENCY);
const DAILY_WINDOW_MS = 24 * 60 * 60 * 1000;

export async function assertAiDailyQuota(userId: string) {
  const createdAfter = new Date(Date.now() - DAILY_WINDOW_MS);
  const [analysisCount, resumeCheckCount] = await Promise.all([
    prisma.analysis.count({ where: { userId, createdAt: { gte: createdAfter } } }),
    prisma.resumeCheck.count({ where: { userId, createdAt: { gte: createdAfter } } })
  ]);

  if (analysisCount + resumeCheckCount >= env.AI_DAILY_QUOTA) {
    throw new AppError(429, "AI_DAILY_QUOTA_EXCEEDED", "The daily AI request limit has been reached. Try again later.");
  }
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
