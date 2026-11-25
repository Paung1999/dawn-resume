import { env } from "../../config/env";
import { AppError } from "../../utils/errors";

export type AiAssistanceSource = "provider" | "deterministic" | "deterministic-fallback";

/**
 * Runs an AI provider call with a rule-based fallback. With the local mock provider only the fallback
 * runs. When a real provider fails with a server-side error, the fallback result is returned with a
 * notice; client errors (such as quota limits) are passed through.
 */
export async function withAiFallback<T>(
  operation: string,
  requestId: string,
  providerCall: () => Promise<T>,
  fallbackCall: () => Promise<T>
): Promise<{ result: T; source: AiAssistanceSource; notice?: string }> {
  if (env.AI_PROVIDER === "mock") return { result: await fallbackCall(), source: "deterministic" };
  try {
    return { result: await providerCall(), source: "provider" };
  } catch (error) {
    if (error instanceof AppError && error.statusCode < 500) throw error;
    const code = error instanceof AppError ? error.code : "AI_UNKNOWN_ERROR";
    const reason = error instanceof AppError ? error.message : "The AI provider request failed.";
    console.warn({ event: "ai_fallback", operation, requestId, code });
    return {
      result: await fallbackCall(),
      source: "deterministic-fallback",
      notice: reason
    };
  }
}
