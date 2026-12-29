import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import { AnalysisReportPage } from "@/pages/analysis-report";
import { api } from "@/lib/api";
import type { Analysis, MatchProof } from "@/lib/types";

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return { ...actual, api: { getAnalysis: vi.fn(), listAnalyses: vi.fn() } };
});

const plainText = "Priya Nair\n\nExperience\n• Moved 40 jobs to Kafka for billing\n• Mentored engineers\n\nSkills\nKafka, Go";
const place = (text: string, section: string, hasNumber = false) => ({ start: plainText.indexOf(text), end: plainText.indexOf(text) + text.length, section, hasNumber });
const skill = (term: string, ...places: number[]) => ({ term, isSkill: true, places });
const proof: MatchProof = {
  version: 1,
  requirements: [
    { text: "Event streaming with Kafka", importance: "required", status: "found", terms: [skill("kafka", 0, 1)] },
    { text: "Kafka and Docker", importance: "general", status: "partly", terms: [skill("kafka", 0, 1), skill("docker")] },
    { text: "GraphQL", importance: "required", status: "missing", terms: [skill("graphql")] },
    { text: "Terraform", importance: "preferred", status: "missing", terms: [skill("terraform")] },
    { text: "Happy to mentor engineers", importance: "general", status: "unclear", terms: [{ term: "engineers", isSkill: false, places: [2] }] }
  ],
  places: [place("Moved 40 jobs to Kafka for billing", "experience", true), place("Kafka, Go", "skills"), place("Mentored engineers", "experience")]
};

function renderReport(changes: Partial<Analysis> = {}) {
  vi.mocked(api.getAnalysis).mockResolvedValue({
    id: "analysis-1", userId: "user-1", resumeId: "resume-1", resumeVersionId: "version-1", jobDescriptionId: "job-1",
    status: "COMPLETED", overallScore: 72, scoringVersion: "v2",
    scoreBreakdownJson: { keywordAlignment: 70, skillsEvidence: 71, achievementsClarity: 60, structureReadability: 90, jobCoverage: 73 },
    matchedKeywordsJson: ["sql"], missingKeywordsJson: ["python"], recommendationsJson: [], aiMetadataJson: { aiSource: "provider" }, proofJson: proof,
    createdAt: "2026-12-01T09:00:00.000Z", updatedAt: "2026-12-01T09:00:00.000Z",
    resume: { name: "Backend resume", sourceType: "BUILDER" }, resumeVersion: { versionNumber: 2, plainText },
    jobDescription: { title: "Backend Engineer", company: "Marlow Freight" },
    ...changes
  });
  return renderWithProviders(<AnalysisReportPage />, { route: "/app/analyses/analysis-1", path: "/app/analyses/:analysisId" });
}
const marks = (selected: boolean) => [...document.querySelectorAll("mark")].filter((mark) => mark.hasAttribute("data-selected") === selected).map((mark) => mark.textContent);

beforeEach(() => {
  vi.mocked(api.listAnalyses).mockResolvedValue([]);
});

describe("match report proof", () => {
  it("counts only the requirements dawn can judge", async () => {
    renderReport();

    expect(await screen.findByRole("heading", { name: "One of three requirements is proven. GraphQL is the first gap." })).toBeInTheDocument();
    expect(screen.getByText(/1 partly found\./)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Terraform\s*Missing/ })).toBeInTheDocument();
    expect(screen.getByText("1 line dawn can't judge")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /mentor engineers/ })).not.toBeInTheDocument();
    expect(screen.getByText("Backend Engineer")).toBeInTheDocument();
    expect(screen.getByText("Marlow Freight. Backend resume, version 2, checked Dec 1, 2026.")).toBeInTheDocument();
  });

  it("highlights the lines behind the chosen requirement and explains it", async () => {
    const { user } = renderReport();

    expect(await screen.findByText("Found in your work experience (next to a number) and skills list.")).toBeInTheDocument();
    expect(marks(true)).toEqual(["Moved 40 jobs to Kafka for billing", "Kafka, Go"]);

    await user.click(screen.getByRole("button", { name: /^GraphQL/ }));
    expect(screen.getByRole("button", { name: /^GraphQL/ })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/Not found: graphql\. It is required/)).toBeInTheDocument();
    expect(marks(true)).toEqual([]);
    expect(marks(false)).toEqual(["Moved 40 jobs to Kafka for billing", "Kafka, Go"]);

    await user.click(screen.getByRole("button", { name: /Kafka and Docker/ }));
    expect(screen.getByText(/skills list\. Not found: docker\./)).toBeInTheDocument();
  });

  it("keeps the whole resume text", async () => {
    renderReport();
    const paper = await screen.findByRole("region", { name: /Your resume/ });
    expect(paper.textContent).toBe(plainText.replaceAll("\n", ""));
  });

  it("puts a missing required skill first, but not one the AI review recognized", async () => {
    const { unmount } = renderReport();
    expect(await screen.findByText(/The job requires “GraphQL”/)).toBeInTheDocument();
    unmount();

    renderReport({ matchedKeywordsJson: ["GraphQL"] });
    expect(await screen.findByText(/The job asks for “Kafka and Docker”, but dawn couldn't find Docker/)).toBeInTheDocument();
  });

  it("doesn't show a found count when dawn can't judge most lines", async () => {
    const vague = { text: "Works well with others", importance: "required" as const, status: "unclear" as const, terms: [] };
    renderReport({ proofJson: { ...proof, requirements: [proof.requirements[0], vague, { ...vague, text: "Curious" }] } });

    expect(await screen.findByRole("heading", { name: "dawn could judge 1 of 3 lines in this job post" })).toBeInTheDocument();
    expect(screen.queryByText(/requirements? (is|are) proven/)).not.toBeInTheDocument();
  });

  it("shows keyword lists for checks made before proof was saved", async () => {
    renderReport({ proofJson: null });

    const keywords = (await screen.findByRole("heading", { name: "Keywords" })).closest("section")!;
    expect(within(keywords).getByText(/Check again to see it/)).toBeInTheDocument();
    expect(within(keywords).getByText("sql")).toBeInTheDocument();
    expect(within(keywords).getByText("python")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: /Your resume/ })).not.toBeInTheDocument();
  });
});

describe("match report score and actions", () => {
  it("says what the score is out of, and nothing when there is no score", async () => {
    const { unmount } = renderReport();
    expect(await screen.findByText("72")).toHaveTextContent("72/100 out of 100");
    unmount();
    renderReport({ overallScore: null });
    expect(await screen.findByText("—")).not.toHaveTextContent("100");
  });

  it("gives the scale of every check for the same job", async () => {
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    const check = { id: "analysis-1", status: "COMPLETED", overallScore: 72, jobDescriptionId: "job-1", createdAt: "2026-12-01T09:00:00.000Z", resume: { name: "Backend resume" } };
    vi.mocked(api.listAnalyses).mockResolvedValue([check, { ...check, id: "analysis-0", overallScore: 64, createdAt: "2026-11-01T09:00:00.000Z" }] as never);
    renderReport();
    const list = await screen.findByRole("list", { name: /^Checks for this job/ });
    expect(within(list).getAllByRole("listitem").map((item) => item.textContent)).toEqual([expect.stringContaining("64/100"), expect.stringContaining("72/100")]);
    expect(screen.getByRole("img", { name: /^Overall score out of 100/ })).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it("shows the parts with their weights", async () => {
    renderReport();
    const table = await screen.findByRole("table", { name: "How the score adds up" });
    expect(within(table).getByRole("row", { name: /Keywords.*35%.*70 out of 100/ })).toBeInTheDocument();
  });

  it("leaves the weights out for checks scored another way", async () => {
    renderReport({ scoringVersion: "v1" });
    const table = await screen.findByRole("table", { name: "What the score is made of" });
    expect(within(table).queryByText("35%")).not.toBeInTheDocument();
  });

  it("offers a tailored copy for a dawn resume and the Builder for an upload", async () => {
    const { unmount } = renderReport();
    expect(await screen.findByRole("link", { name: "Tailor a copy" })).toHaveAttribute("href", "/app/analyses/analysis-1/tailor");
    expect(screen.getByRole("link", { name: "Check again" })).toHaveAttribute("href", "/app/check?resumeId=resume-1&jobId=job-1");
    unmount();

    renderReport({ resume: { name: "cv.pdf", sourceType: "IMPORTED" } });
    expect(await screen.findByRole("link", { name: "Edit in Builder" })).toHaveAttribute("href", "/app/resumes/import/resume-1");
    expect(screen.getByText(/with “Edit in Builder”/)).toBeInTheDocument();
  });

  it.each([["PROCESSING", "Checking the match"], ["FAILED", "The check did not finish"], ["CANCELLED", "This check was cancelled"]] as const)("explains a %s check", async (status, title) => {
    renderReport({ status, overallScore: null, proofJson: null });
    expect(await screen.findByRole("heading", { name: title })).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});

describe("match report scoring source", () => {
  it("says the check used only dawn's rules when the AI review failed", async () => {
    renderReport({ aiMetadataJson: { aiSource: "deterministic-fallback", aiFallbackReason: "The AI provider took too long to respond." } });

    expect(await screen.findByText(/AI review wasn't available for this check/)).toBeInTheDocument();
    expect(screen.getByText(/The score comes from dawn's rules only/)).toBeInTheDocument();
    expect(screen.queryByText(/took too long/)).not.toBeInTheDocument();
  });

  it.each([[{ aiSource: "provider" }], [{}]])("says the score blends in an AI review for %j", async (aiMetadataJson) => {
    renderReport({ aiMetadataJson });

    expect(await screen.findByText(/blends dawn's rules with an AI review/)).toBeInTheDocument();
    expect(screen.queryByText(/AI review wasn't available/)).not.toBeInTheDocument();
  });
});
