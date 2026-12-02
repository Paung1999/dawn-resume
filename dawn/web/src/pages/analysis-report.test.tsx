import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import { AnalysisReportPage } from "@/pages/analysis-report";
import { api } from "@/lib/api";
import type { Analysis } from "@/lib/types";

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return { ...actual, api: { getAnalysis: vi.fn(), listAnalyses: vi.fn() } };
});

function analysis(aiMetadataJson: Analysis["aiMetadataJson"]): Analysis {
  return {
    id: "analysis-1",
    userId: "user-1",
    resumeId: "resume-1",
    resumeVersionId: "version-1",
    jobDescriptionId: "job-1",
    status: "COMPLETED",
    overallScore: 72,
    scoreBreakdownJson: { keywordAlignment: 70, skillsEvidence: 70, achievementsClarity: 60, structureReadability: 90, jobCoverage: 70 },
    matchedKeywordsJson: ["sql"],
    missingKeywordsJson: ["python"],
    recommendationsJson: [],
    scoringVersion: "v2",
    aiMetadataJson,
    createdAt: "2026-12-01T09:00:00.000Z",
    updatedAt: "2026-12-01T09:00:00.000Z"
  };
}

function renderReport(aiMetadataJson: Analysis["aiMetadataJson"]) {
  vi.mocked(api.getAnalysis).mockResolvedValue(analysis(aiMetadataJson));
  return renderWithProviders(<AnalysisReportPage />, { route: "/app/analyses/analysis-1", path: "/app/analyses/:analysisId" });
}

beforeEach(() => {
  vi.mocked(api.listAnalyses).mockResolvedValue([]);
});

describe("ATS report scoring source", () => {
  it("says the check used rule-based signals when the AI review failed", async () => {
    renderReport({ aiSource: "deterministic-fallback", aiFallbackReason: "The AI provider took too long to respond." });

    expect(await screen.findByText(/AI review wasn't available for this check/)).toBeInTheDocument();
    expect(screen.getByText("Scored with dawn's rule-based ATS signals")).toBeInTheDocument();
    expect(screen.queryByText(/took too long/)).not.toBeInTheDocument();
  });

  it("shows no notice when the AI review ran", async () => {
    renderReport({ aiSource: "provider" });

    expect(await screen.findByText("Powered by AI + deterministic ATS signals")).toBeInTheDocument();
    expect(screen.queryByText(/AI review wasn't available/)).not.toBeInTheDocument();
  });

  it("treats older checks without a saved source as AI-scored", async () => {
    renderReport({});

    expect(await screen.findByText("Powered by AI + deterministic ATS signals")).toBeInTheDocument();
  });
});
