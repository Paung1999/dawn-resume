import { createHash } from "node:crypto";
import type { AiResumeHealthResult, ResumeHealthInput } from "../../services/ai/types";
import { combineResumeHealthScoring, type ResumeHealthAnalysisResult } from "../../services/resumeChecker/analysis";
import { runResumeCheckerScoring } from "../../services/resumeChecker/scoring";
import { AppError } from "../../utils/errors";
import { renderResumePlainText } from "./document";
import type { ResumeContent } from "./schema";

const cacheVersion = 1;

export type BuilderResumeHealthCache = {
  version: typeof cacheVersion;
  contentHash: string;
  deterministicResult: ResumeHealthAnalysisResult;
  fullReview?: {
    contentHash: string;
    checkedAt: string;
    analysis: ResumeHealthAnalysisResult;
  };
};

export type BuilderResumeHealthSnapshot = ResumeHealthAnalysisResult & {
  contentHash: string;
  reviewState: "not-checked" | "stale" | "current" | "unavailable";
  checkedAt?: string;
  aiReviewUnavailable: boolean;
  aiErrorMessage?: string;
  cached: boolean;
};

export type BuilderResumeHealthInput = {
  text: string;
  source: { sourceType: "BUILDER"; pageCount: null };
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function cachedAnalysis(value: unknown): value is ResumeHealthAnalysisResult {
  return isRecord(value)
    && typeof value.overallScore === "number"
    && typeof value.grade === "string"
    && isRecord(value.documentSynopsis)
    && isRecord(value.dataIdentification)
    && isRecord(value.lexicalAnalysis)
    && isRecord(value.semanticAnalysis)
    && Array.isArray(value.recommendations);
}

function readCache(value: unknown): BuilderResumeHealthCache | undefined {
  if (!isRecord(value) || value.version !== cacheVersion || typeof value.contentHash !== "string" || !cachedAnalysis(value.deterministicResult)) return undefined;
  const fullReviewValue = value.fullReview;
  const fullReview = isRecord(fullReviewValue)
    && typeof fullReviewValue.contentHash === "string"
    && typeof fullReviewValue.checkedAt === "string"
    && cachedAnalysis(fullReviewValue.analysis)
    ? {
        contentHash: fullReviewValue.contentHash,
        checkedAt: fullReviewValue.checkedAt,
        analysis: fullReviewValue.analysis
      }
    : undefined;
  return {
    version: cacheVersion,
    contentHash: value.contentHash,
    deterministicResult: value.deterministicResult,
    ...(fullReview ? { fullReview } : {})
  };
}

export function hashBuilderResumeContent(content: ResumeContent) {
  return createHash("sha256").update(JSON.stringify(content)).digest("hex");
}

export function mapBuilderContentToCheckerInput(content: ResumeContent): BuilderResumeHealthInput {
  return {
    text: renderResumePlainText(content),
    source: { sourceType: "BUILDER", pageCount: null }
  };
}

function deterministicResult(content: ResumeContent) {
  const input = mapBuilderContentToCheckerInput(content);
  const signals = runResumeCheckerScoring(input.text, input.source);
  return {
    input,
    signals,
    analysis: combineResumeHealthScoring(signals, undefined, "not-requested")
  };
}

export function prepareBuilderResumeHealthCache(content: ResumeContent, previousValue?: unknown): BuilderResumeHealthCache {
  const contentHash = hashBuilderResumeContent(content);
  const previous = readCache(previousValue);
  if (previous?.contentHash === contentHash) return previous;

  const computed = deterministicResult(content);
  return {
    version: cacheVersion,
    contentHash,
    deterministicResult: computed.analysis,
    ...(previous?.fullReview ? { fullReview: previous.fullReview } : {})
  };
}

export function getBuilderResumeHealthSnapshot(content: ResumeContent, previousValue?: unknown): BuilderResumeHealthSnapshot {
  const cache = prepareBuilderResumeHealthCache(content, previousValue);
  const reviewIsCurrent = cache.fullReview?.contentHash === cache.contentHash;
  const analysis = reviewIsCurrent ? cache.fullReview!.analysis : cache.deterministicResult;
  const reviewState = cache.fullReview ? reviewIsCurrent ? "current" : "stale" : "not-checked";
  return {
    ...analysis,
    contentHash: cache.contentHash,
    reviewState,
    ...(reviewIsCurrent ? { checkedAt: cache.fullReview!.checkedAt } : {}),
    aiReviewUnavailable: false,
    cached: false
  };
}

export async function reviewBuilderResumeHealth(
  content: ResumeContent,
  previousValue: unknown,
  provider: string,
  analyze: (input: ResumeHealthInput) => Promise<AiResumeHealthResult>,
  checkedAt = new Date().toISOString()
): Promise<{ cache: BuilderResumeHealthCache; snapshot: BuilderResumeHealthSnapshot }> {
  const cache = prepareBuilderResumeHealthCache(content, previousValue);
  if (cache.fullReview?.contentHash === cache.contentHash) {
    return {
      cache,
      snapshot: {
        ...cache.fullReview.analysis,
        contentHash: cache.contentHash,
        reviewState: "current" as const,
        checkedAt: cache.fullReview.checkedAt,
        aiReviewUnavailable: false,
        cached: true
      }
    };
  }

  const { input, signals } = deterministicResult(content);
  try {
    const ai = await analyze({
      resumeText: input.text,
      deterministicSignals: {
        documentSynopsis: signals.documentSynopsis.metrics,
        dataIdentification: signals.dataIdentification.metrics,
        lexicalAnalysis: signals.lexicalAnalysis.metrics,
        semanticAnalysis: signals.semanticAnalysis.metrics
      }
    });
    const analysis = combineResumeHealthScoring(signals, ai, provider);
    const nextCache: BuilderResumeHealthCache = {
      ...cache,
      fullReview: { contentHash: cache.contentHash, checkedAt, analysis }
    };
    return {
      cache: nextCache,
      snapshot: {
        ...analysis,
        contentHash: cache.contentHash,
        reviewState: "current" as const,
        checkedAt,
        aiReviewUnavailable: false,
        cached: false
      }
    };
  } catch (error) {
    const code = error instanceof AppError ? error.code : "AI_UNAVAILABLE";
    const analysis = combineResumeHealthScoring(signals, undefined, provider, code);
    return {
      cache,
      snapshot: {
        ...analysis,
        contentHash: cache.contentHash,
        reviewState: "unavailable" as const,
        aiReviewUnavailable: true,
        aiErrorMessage: "AI review unavailable. Your deterministic score is shown; retry to request the AI review.",
        cached: false
      }
    };
  }
}
