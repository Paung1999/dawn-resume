import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import { Route, Routes, useLocation } from "react-router-dom";
import { renderWithProviders } from "@/test/render";
import { CheckPage, HistoryRedirect, ResumeCheckerRedirect } from "@/pages/check";
import { api, ApiError } from "@/lib/api";

vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: { id: "user-1" } }) }));
vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    api: {
      listResumes: vi.fn(), listBuilderResumes: vi.fn(), listJobs: vi.fn(), listAnalyses: vi.fn(), listResumeChecks: vi.fn(),
      getResumePreview: vi.fn(), uploadResume: vi.fn(), createJob: vi.fn(), createAnalysis: vi.fn(), createResumeCheck: vi.fn()
    }
  };
});

function Address() {
  const { pathname, search, hash } = useLocation();
  return <p data-testid="address">{pathname + search + hash}</p>;
}
const app = (
  <>
    <Address />
    <Routes>
      <Route path="/app/check" element={<CheckPage />} />
      <Route path="/app/checker" element={<ResumeCheckerRedirect />} />
      <Route path="/app/analyses" element={<HistoryRedirect />} />
      <Route path="*" element={<p>Report</p>} />
    </Routes>
  </>
);

const built = { id: "built-1", name: "Backend resume", sourceType: "BUILDER", updatedAt: "2026-12-20T10:00:00Z" };
const uploaded = { id: "upload-1", name: "priya.txt", sourceType: "IMPORTED", updatedAt: "2026-12-10T10:00:00Z" };
const job = { id: "job-1", title: "Platform Engineer", company: "Oakfield Energy" };
const address = () => screen.getByTestId("address").textContent;

beforeEach(() => {
  vi.resetAllMocks();
  // As on a phone, where the page shows no preview.
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  Element.prototype.scrollIntoView = vi.fn();
  vi.mocked(api.listResumes).mockResolvedValue([uploaded] as never);
  vi.mocked(api.listBuilderResumes).mockResolvedValue([built] as never);
  vi.mocked(api.listJobs).mockResolvedValue([job] as never);
  vi.mocked(api.listAnalyses).mockResolvedValue([]);
  vi.mocked(api.listResumeChecks).mockResolvedValue([]);
  vi.mocked(api.getResumePreview).mockImplementation(async (id) => ({ resume: { id }, file: null, preview: { kind: "STRUCTURED_CONTENT", text: "Mya, engineer" } }) as never);
  vi.mocked(api.createAnalysis).mockResolvedValue({ id: "analysis-1" } as never);
  vi.mocked(api.createResumeCheck).mockResolvedValue({ id: "check-1" } as never);
});

const ready = (name: string) => waitFor(() => expect(screen.getByRole("button", { name })).toBeEnabled());

describe("Checks", () => {
  it("starts with the newest resume, and checks the chosen one against a saved job", async () => {
    const { user } = renderWithProviders(app, { route: "/app/check" });
    expect(await screen.findByRole("radio", { name: /Backend resume Made in dawn/ })).toBeChecked();

    await user.click(screen.getByRole("radio", { name: /priya.txt Uploaded/ }));
    await user.selectOptions(await screen.findByLabelText("Which job?"), "Platform Engineer, Oakfield Energy");
    await ready("Check the match");
    await user.click(screen.getByRole("button", { name: "Check the match" }));

    expect(api.createAnalysis).toHaveBeenCalledWith("upload-1", "job-1");
    await waitFor(() => expect(address()).toBe("/app/analyses/analysis-1"));
  });

  it("preselects the resume and job named in the address", async () => {
    renderWithProviders(app, { route: "/app/check?resumeId=upload-1&jobId=job-1" });
    expect(await screen.findByRole("radio", { name: /priya.txt/ })).toBeChecked();
    await waitFor(() => expect(screen.getByLabelText("Which job?")).toHaveValue("job-1"));
  });

  it("does not start a check without a job", async () => {
    const { user } = renderWithProviders(app, { route: "/app/check" });
    await screen.findByRole("option", { name: "Platform Engineer, Oakfield Energy" });
    await ready("Check the match");
    await user.click(screen.getByRole("button", { name: "Check the match" }));
    expect(api.createAnalysis).not.toHaveBeenCalled();
  });

  it("saves a pasted job once, even when the check has to be started again", async () => {
    vi.mocked(api.createJob).mockImplementation(async () => { vi.mocked(api.listJobs).mockResolvedValue([job, { id: "job-2", title: "Analyst" }] as never); return { id: "job-2" } as never; });
    vi.mocked(api.createAnalysis).mockRejectedValueOnce(new ApiError(429, "QUOTA", "Try again later."));
    const { user } = renderWithProviders(app, { route: "/app/check" });
    await user.click(await screen.findByRole("button", { name: "Paste a job" }));
    await user.type(screen.getByLabelText("Role title"), "Analyst");
    await user.type(screen.getByLabelText("Job description"), "Build weekly reports and explain them.");
    await ready("Check the match");
    await user.click(screen.getByRole("button", { name: "Check the match" }));

    expect(await screen.findByText("Try again later.")).toBeInTheDocument();
    expect(screen.getByLabelText("Which job?")).toHaveValue("job-2");
    await user.click(screen.getByRole("button", { name: "Check the match" }));
    await waitFor(() => expect(address()).toBe("/app/analyses/analysis-1"));
    expect(api.createJob).toHaveBeenCalledTimes(1);
    expect(api.createAnalysis).toHaveBeenLastCalledWith("built-1", "job-2");
  });

  it("points at the part of a pasted job the server turned down", async () => {
    vi.mocked(api.createJob).mockRejectedValue(new ApiError(400, "VALIDATION_ERROR", "The request is invalid."));
    const { user } = renderWithProviders(app, { route: "/app/check" });
    await user.click(await screen.findByRole("button", { name: "Paste a job" }));
    await user.type(screen.getByLabelText("Role title"), "Analyst");
    await user.type(screen.getByLabelText("Job description"), `Short${" ".repeat(30)}`);
    await ready("Check the match");
    await user.click(screen.getByRole("button", { name: "Check the match" }));

    const text = screen.getByLabelText("Job description");
    await waitFor(() => expect(text).toHaveFocus());
    expect(text).toBeInvalid();
    expect(text).toHaveAccessibleDescription("Paste at least 30 characters of the job description. dawn saves it to Applications.");
    expect(screen.getByRole("alert")).toHaveTextContent("Paste at least 30 characters");
  });

  it("reads out a failed upload and ties it to the upload button", async () => {
    vi.mocked(api.uploadResume).mockRejectedValue(new ApiError(400, "RESUME_TEXT_EMPTY", "The PDF does not contain extractable text."));
    const { user } = renderWithProviders(app, { route: "/app/check" });
    const upload = await screen.findByLabelText("Upload a file");
    await user.upload(upload, new File(["x"], "scan.pdf", { type: "application/pdf" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The PDF does not contain extractable text.");
    expect(upload).toHaveAccessibleDescription(/^The PDF does not contain extractable text\. PDF, DOCX or TXT/);
  });

  it("checks a resume made in dawn on its own", async () => {
    const { user } = renderWithProviders(app, { route: "/app/check" });
    await user.click(await screen.findByRole("button", { name: "No job" }));
    await ready("Check the resume");
    await user.click(screen.getByRole("button", { name: "Check the resume" }));
    expect(api.createResumeCheck).toHaveBeenCalledWith("built-1");
    await waitFor(() => expect(address()).toBe("/app/checker/check-1"));
  });

  it("chooses a file once it is uploaded, and explains when it has no text", async () => {
    const scan = { ...uploaded, id: "upload-2", name: "scan.pdf", updatedAt: "2026-12-27T10:00:00Z" };
    vi.mocked(api.uploadResume).mockImplementation(async () => { vi.mocked(api.listResumes).mockResolvedValue([scan, uploaded] as never); return { resume: scan } as never; });
    vi.mocked(api.getResumePreview).mockResolvedValue({ file: null, preview: { text: " " } } as never);
    const { user } = renderWithProviders(app, { route: "/app/check?resumeId=upload-1" });
    await screen.findByRole("radio", { name: /priya.txt/ });
    await user.upload(screen.getByLabelText("Upload a file"), new File(["x"], "scan.pdf", { type: "application/pdf" }));
    expect(await screen.findByRole("radio", { name: /scan.pdf/ })).toBeChecked();
    expect(await screen.findByText(/could not read any text in this file/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Check the match" })).toBeDisabled();
  });

  it("lists checks with and without a job together, newest first", async () => {
    vi.mocked(api.listAnalyses).mockResolvedValue([{ id: "a1", status: "COMPLETED", overallScore: 79, createdAt: "2026-12-20T10:00:00Z", jobDescription: job, resume: built, resumeVersion: { versionNumber: 2 } }] as never);
    vi.mocked(api.listResumeChecks).mockResolvedValue([{ id: "c1", status: "FAILED", createdAt: "2026-12-26T10:00:00Z", resume: uploaded, resumeVersion: { versionNumber: 1 } }] as never);
    renderWithProviders(app, { route: "/app/check" });

    const rows = within(await screen.findByRole("table", { name: "Past checks" })).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(2);
    expect(screen.getByRole("columnheader", { name: "Score out of 100" })).toBeInTheDocument();
    expect(within(rows[0]).getByRole("link", { name: "Resume only" })).toHaveAttribute("href", "/app/checker/c1");
    expect(rows[0]).toHaveTextContent("Failed");
    expect(rows[0]).not.toHaveTextContent("version");
    expect(within(rows[1]).getByRole("link", { name: "Platform Engineer" })).toHaveAttribute("href", "/app/analyses/a1");
    expect(rows[1]).toHaveTextContent("Backend resume, version 2");
  });

  it("shows the score once a running check finishes", async () => {
    const running = { id: "c1", status: "PROCESSING", createdAt: "2026-12-26T10:00:00Z", resume: uploaded };
    vi.mocked(api.listResumeChecks).mockResolvedValueOnce([running] as never).mockResolvedValue([{ ...running, status: "COMPLETED", overallScore: 88 }] as never);
    renderWithProviders(app, { route: "/app/check" });
    expect(await screen.findByText("Checking")).toBeInTheDocument();
    expect(await screen.findByText("88", undefined, { timeout: 3500 })).toBeInTheDocument();
  });

  it("still lists the checks it could load", async () => {
    vi.mocked(api.listAnalyses).mockRejectedValue(new Error("offline"));
    vi.mocked(api.listResumeChecks).mockResolvedValue([{ id: "c1", status: "COMPLETED", overallScore: 88, createdAt: "2026-12-26T10:00:00Z", resume: uploaded }] as never);
    renderWithProviders(app, { route: "/app/check" });
    expect(await screen.findByText("Could not load all of your past checks.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Resume only" })).toBeInTheDocument();
  });

  it("sends the old addresses here", async () => {
    const { unmount } = renderWithProviders(app, { route: "/app/checker?resumeId=upload-1" });
    expect(await screen.findByRole("radio", { name: /priya.txt/ })).toBeChecked();
    expect(screen.getByRole("button", { name: "No job" })).toHaveAttribute("aria-pressed", "true");
    unmount();

    renderWithProviders(app, { route: "/app/analyses" });
    expect(address()).toBe("/app/check#past-checks");
    await waitFor(() => expect(screen.getByRole("heading", { name: "Past checks" })).toHaveFocus());
  });
});
