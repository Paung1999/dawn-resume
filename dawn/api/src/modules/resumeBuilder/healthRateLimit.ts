import { env } from "../../config/env";
import { AppError } from "../../utils/errors";

const windowMs = 60_000;
const buckets = new Map<string, { count: number; resetAt: number }>();

/** AI reviews use the app's existing per-user/IP request limit; deterministic reads are not rate limited. */
export function assertResumeHealthRateLimit(userId: string, ipAddress?: string) {
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }

  const key = `${userId}:${ipAddress ?? "unknown"}`;
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  if (bucket.count >= env.SPELLCHECK_RATE_LIMIT_PER_MINUTE) {
    throw new AppError(429, "RESUME_HEALTH_RATE_LIMITED", "Too many AI resume health reviews. Try again shortly.");
  }
  bucket.count += 1;
}
