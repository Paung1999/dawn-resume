import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import { ResumeCheckReportPage } from "@/pages/resume-check-report";
import { fixesFor, reportHeadline } from "@/lib/resume-report";
import { api, ApiError } from "@/lib/api";
import type { ResumeCheck, ResumeCheckFinding, ResumeCheckItem, ResumeCheckSection } from "@/lib/types";

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return { ...actual, api: { getResumeCheck: vi.fn(), retryResumeCheck: vi.fn(), cancelResumeCheck: vi.fn() } };
});

const plainText = "Priya Nair\n\nExperience\n• Built the query planner for the API\n• Cut load time by 40% for customers";
const weakLine = "Built the query planner for the API";
const item = (id: string, status: ResumeCheckItem["status"] = "PASS", evidence: string[] = []): ResumeCheckItem => ({ id, status, evidence, label: id, message: "", score: 0 });
const section = (score: number, checks: ResumeCheckItem[], metrics = {}): ResumeCheckSection => ({ score, checks, metrics });
const finding = (id: string, title: string, severity: ResumeCheckFinding["severity"] = "low"): ResumeCheckFinding => ({ id, title, severity, section: "", explanation: `${title}.`, suggestedAction: "Do it.", evidence: [], needsReview: false });

function report(changes: Partial<ResumeCheck> = {}): ResumeCheck {
  return {
    id: "check-1", userId: "user-1", resumeId: "resume-1", resumeVersionId: "version-1", status: "COMPLETED", overallScore: 88, grade: "B", scoringVersion: "v1", parserVersion: "v1",
    documentSynopsisJson: section(84, [item("extractable-text"), item("word-count", "WARNING"), item("page-count", "UNAVAILABLE")], { wordCount: 161, pageCount: null }),
    dataIdentificationJson: section(93, [item("email"), item("linkedin", "WARNING")]),
    lexicalAnalysisJson: section(92, [item("action-language", "WARNING", ["built", "reduced", "shipped"])]),
    semanticAnalysisJson: { ...section(83, [item("measurable-achievements", "FAIL"), item("hard-skills", "PASS", ["sql", "react"])], { achievementCount: 1 }), aiSummary: "A backend engineer." },
    recommendationsJson: [finding("add-measurable-results", "Add more measurable results", "high")],
    aiMetadataJson: { provider: "openai-compatible", aiAvailable: true },
    createdAt: "2026-12-01T09:00:00.000Z", updatedAt: "2026-12-01T09:00:00.000Z",
    resume: { id: "resume-1", name: "priya.txt", sourceType: "IMPORTED" },
    resumeVersion: { id: "version-1", versionNumber: 1, createdAt: "", plainText },
    linesWithoutResult: [{ start: plainText.indexOf(weakLine), end: plainText.indexOf(weakLine) + weakLine.length }],
    ...changes
  };
}
function renderReport(changes: Partial<ResumeCheck> = {}) {
  vi.mocked(api.getResumeCheck).mockResolvedValue(report(changes));
  return renderWithProviders(<ResumeCheckReportPage />, { route: "/app/checker/check-1", path: "/app/checker/:resumeCheckId" });
}

beforeEach(() => vi.resetAllMocks());

describe("resume report", () => {
  it("sums up the score and lists the fixes, most important first", async () => {
    renderReport();

    expect(await screen.findByRole("heading", { level: 1, name: "A good base, with four things to fix" })).toBeInTheDocument();
    expect(screen.getByText("88")).toHaveTextContent("88/100");
    const sections = screen.getByRole("region", { name: "Everything dawn checked" });
    for (const summary of sections.querySelectorAll("summary")) expect(summary).toHaveTextContent(/Score: \d+\/100 out of 100$/);
    expect(screen.getByText("Grade B. priya.txt, checked Dec 1, 2026.")).toBeInTheDocument();
    const fixes = screen.getByRole("region", { name: "Fix these first" });
    expect(within(fixes).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual(["Show what changed", "Say a little more", "Vary your opening verbs", "Add your LinkedIn address"]);
    expect(within(fixes).getByText(/has 161 words/)).toBeInTheDocument();
    expect(within(fixes).getByText("dawn found three: built, reduced and shipped.")).toBeInTheDocument();
  });

  it("marks the lines without a result and jumps to them", async () => {
    const { user } = renderReport();
    const jump = await screen.findByRole("button", { name: "Marked on your resume" });
    expect([...document.querySelectorAll("mark")].map((mark) => mark.textContent)).toEqual([weakLine]);

    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    await user.click(jump);
    expect(scroll).toHaveBeenCalled();
    expect(screen.getByRole("region", { name: "Your resume, with lines to improve marked" })).toHaveFocus();
  });

  it("marks nothing when the resume already shows results", async () => {
    renderReport({ semanticAnalysisJson: section(95, [item("measurable-achievements")]), recommendationsJson: [] });
    await screen.findByRole("region", { name: "Your resume" });
    expect(document.querySelector("mark")).toBeNull();
  });

  it("lists every check in words", async () => {
    renderReport();
    const checked = await screen.findByRole("region", { name: "Everything dawn checked" });
    const line = (text: string) => within(checked).getByText(text).closest("li")!;
    expect(line("Length: 161 words")).toHaveTextContent("Improve");
    expect(line("Email address")).toHaveTextContent("Good");
    expect(line("Number of pages")).toHaveTextContent("Not checked");
    expect(line("1 line with a measurable result")).toHaveTextContent("Improve");
    expect(line("Hard skills")).toHaveTextContent("sql, react");
    expect(within(checked).getByText("A backend engineer.")).toBeInTheDocument();
  });

  it("shows four fixes until asked for the rest", async () => {
    const { user } = renderReport({ recommendationsJson: [finding("F1", "Missing dates for job training"), finding("F1", "Incomplete education details")] });
    await user.click(await screen.findByRole("button", { name: "Show all 6" }));
    expect(screen.getByRole("heading", { name: "Incomplete education details" })).toBeInTheDocument();
  });

  it("links to the Builder and to a job check", async () => {
    const { unmount } = renderReport();
    expect(await screen.findByRole("link", { name: "Edit in Builder" })).toHaveAttribute("href", "/app/resumes/import/resume-1");
    expect(screen.getByRole("link", { name: "Compare with a job" })).toHaveAttribute("href", "/app/check?resumeId=resume-1");
    unmount();
    renderReport({ resume: { id: "resume-1", name: "Backend resume", sourceType: "BUILDER" } });
    expect(await screen.findByRole("link", { name: "Edit in Builder" })).toHaveAttribute("href", "/app/resumes/resume-1/build/heading");
    expect(screen.getByText(/Backend resume, version 1,/)).toBeInTheDocument();
  });

  it("says when the AI review was missing", async () => {
    renderReport({ aiMetadataJson: { provider: "openai-compatible", aiAvailable: false } });
    expect(await screen.findByText(/AI review wasn't available/)).toBeInTheDocument();
  });

  it("retries a failed check, and says why it can't", async () => {
    vi.mocked(api.retryResumeCheck).mockRejectedValue(new ApiError(409, "RESUME_CHECK_NOT_RETRYABLE", "This resume check can no longer be retried."));
    const { user } = renderReport({ status: "FAILED", errorCode: "AI_TIMEOUT", overallScore: null, grade: null });
    expect(await screen.findByText(/AI_TIMEOUT/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("can no longer be retried");
  });

  it("cancels only a waiting check", async () => {
    const { user, unmount } = renderReport({ status: "QUEUED" });
    await user.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(api.cancelResumeCheck).toHaveBeenCalledWith("check-1");
    unmount();
    renderReport({ status: "PROCESSING" });
    expect(await screen.findByRole("heading", { name: "Checking your resume" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
  });
});

describe("fixes", () => {
  it("puts a missing part of the resume before advice on the writing, however badly each scored", () => {
    const titles = fixesFor(report({ dataIdentificationJson: section(50, [item("experience", "WARNING")]), semanticAnalysisJson: section(40, [item("soft-skills", "FAIL")]), recommendationsJson: [] })).map((fix) => fix.title);
    expect(titles).toEqual(["Add your work history", "Say a little more", "Vary your opening verbs", "Show how you work with others"]);
  });

  it("doesn't repeat what a check already covers", () => {
    const titles = fixesFor(report({ recommendationsJson: [finding("few-measurable-achievements", "Add more measurable achievements", "high"), finding("F1", "LinkedIn URL missing")] })).map((fix) => fix.title);
    expect(titles).toHaveLength(4);
  });

  it("keeps a finding the checks missed, and only one per topic", () => {
    const titles = fixesFor(report({ dataIdentificationJson: section(100, [item("linkedin")]), recommendationsJson: [finding("F1", "Incomplete LinkedIn URL", "medium"), finding("F2", "LinkedIn Profile")] })).map((fix) => fix.title);
    expect(titles).toContain("Incomplete LinkedIn URL");
    expect(titles).not.toContain("LinkedIn Profile");
  });

  it.each([[95, 0, "A strong resume, with nothing to fix"], [72, 1, "A fair start, with one thing to fix"], [40, 12, "Not ready yet, with 12 things to fix"]])("sums up a score of %i with %i fixes", (score, count, headline) => {
    expect(reportHeadline(score, count)).toBe(headline);
  });
});
