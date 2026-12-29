import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import { JobsPage } from "@/pages/jobs";
import { api, ApiError } from "@/lib/api";
import { localToday } from "@/lib/applications";
import type { JobDescription } from "@/lib/types";

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    api: { listJobs: vi.fn(), listResumes: vi.fn(), listBuilderResumes: vi.fn(), getJob: vi.fn(), updateApplication: vi.fn(), createJob: vi.fn(), deleteJob: vi.fn() }
  };
});

function job(id: string, title: string, fields: Partial<JobDescription> = {}): JobDescription {
  return {
    id, title, userId: "user-1", company: "Lotus Bank", sourceText: "", normalizedText: "",
    createdAt: "2026-11-01T09:00:00.000Z", updatedAt: "2026-11-01T09:00:00.000Z", statusChangedAt: "2026-11-01T09:00:00.000Z",
    applicationStatus: "SAVED", ...fields
  };
}

// Follow-up dates far in the past or future, so the tests don't depend on today's date.
const jobs = [
  job("job-saved", "Senior Accountant", { coverLetter: { id: "letter-1", updatedAt: "2026-11-02T09:00:00.000Z" } }),
  job("job-overdue", "Finance Analyst", { applicationStatus: "APPLIED", appliedAt: "2026-11-03T00:00:00.000Z", followUpAt: "2020-01-01T00:00:00.000Z" }),
  job("job-upcoming", "Audit Associate", { applicationStatus: "INTERVIEW", followUpAt: "2099-01-01T00:00:00.000Z" }),
  job("job-closed", "Tax Officer", { applicationStatus: "REJECTED", followUpAt: "2020-01-01T00:00:00.000Z" })
];

beforeEach(() => {
  vi.mocked(api.listJobs).mockResolvedValue(jobs);
  vi.mocked(api.listResumes).mockResolvedValue([]);
  vi.mocked(api.listBuilderResumes).mockResolvedValue([]);
  vi.mocked(api.getJob).mockImplementation(async (id) => ({ ...jobs.find((item) => item.id === id)!, events: [] }) as never);
  vi.mocked(api.updateApplication).mockReset();
});

const rowButton = (title: string) => screen.getByRole("button", { name: new RegExp(`^${title}`) });
const details = (title: string) => within(screen.getByRole("complementary", { name: title }));

describe("Applications", () => {
  it("shows the form straight away when there are no jobs, then opens the saved job", async () => {
    vi.mocked(api.listJobs).mockResolvedValueOnce([]);
    vi.mocked(api.createJob).mockResolvedValue(jobs[0]);
    const { user } = renderWithProviders(<JobsPage />);
    expect(await screen.findByRole("heading", { name: "No jobs yet" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add job" })).not.toBeInTheDocument();

    await user.type(screen.getByLabelText("Role title"), "Senior Accountant");
    await user.type(screen.getByLabelText("Job description"), "Prepare the monthly accounts and reports.");
    await user.click(screen.getByRole("button", { name: "Save job" }));
    expect(await screen.findByRole("complementary", { name: "Senior Accountant" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add job" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Role title")).not.toBeInTheDocument();
  });

  it("points at the field the server turned down, and keeps what was typed", async () => {
    vi.mocked(api.createJob).mockRejectedValue(new ApiError(400, "VALIDATION_ERROR", "The request is invalid."));
    const { user } = renderWithProviders(<JobsPage />, { route: "/app/jobs?new" });
    const title = await screen.findByLabelText("Role title");
    const text = screen.getByLabelText("Job description");
    await user.type(title, " ");
    await user.type(text, "Prepare the monthly accounts and reports.");
    await user.click(screen.getByRole("button", { name: "Save job" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Enter the role title.");
    expect(title).toBeInvalid();
    expect(title).toHaveFocus();
    expect(title).toHaveAccessibleDescription("Enter the role title.");

    await user.type(title, "Accountant");
    await user.clear(text);
    await user.type(text, `Short${" ".repeat(30)}`);
    await user.click(screen.getByRole("button", { name: "Save job" }));
    await waitFor(() => expect(text).toHaveFocus());
    expect(text).toHaveAccessibleDescription("Paste at least 30 characters of the job description.");
    expect(title).not.toHaveAttribute("aria-invalid");
    expect(title).toHaveValue(" Accountant");
  });

  it("opens the form when Overview asks for a new job", async () => {
    renderWithProviders(<JobsPage />, { route: "/app/jobs?new" });
    await screen.findByRole("table");
    expect(screen.getByLabelText("Role title")).toBeInTheDocument();
  });

  it("counts applications per stage, and the follow-ups filter shows only open ones that are due", async () => {
    const { user } = renderWithProviders(<JobsPage />);
    await screen.findByRole("table");
    expect(screen.getByRole("columnheader", { name: "Match out of 100" })).toBeInTheDocument();

    const filters = within(screen.getByRole("group", { name: "Filter applications by stage" }));
    for (const name of ["All 4", "Saved 1", "Applied 1", "Interview 1", "Offer 0", "Closed 1", "Follow-ups due 1"]) {
      expect(filters.getByRole("button", { name })).toBeInTheDocument();
    }

    await user.click(filters.getByRole("button", { name: "Follow-ups due 1" }));
    const rows = within(screen.getByRole("table", { name: /^Follow-ups due applications/ })).getAllByRole("rowheader");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveTextContent("Finance Analyst");
  });

  it("opens the first job's details, and another job's when its row is chosen", async () => {
    const { user } = renderWithProviders(<JobsPage />);
    // The overdue follow-up is listed first.
    expect(await screen.findByRole("complementary", { name: "Finance Analyst" })).toBeInTheDocument();

    await user.click(rowButton("Senior Accountant"));
    expect(rowButton("Senior Accountant")).toHaveAttribute("aria-pressed", "true");
    expect(details("Senior Accountant").getByRole("link", { name: "Edit cover letter" })).toHaveAttribute("href", "/app/jobs/job-saved/cover-letter");

    await user.click(rowButton("Audit Associate"));
    expect(details("Audit Associate").getByRole("link", { name: "Write cover letter" })).toBeInTheDocument();
  });

  it("opens the job named in the address", async () => {
    renderWithProviders(<JobsPage />, { route: "/app/jobs?job=job-upcoming" });
    expect(await screen.findByRole("complementary", { name: "Audit Associate" })).toBeInTheDocument();
  });

  it("moves to the details on phones, and back to the list", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    try {
      const { user } = renderWithProviders(<JobsPage />);
      await screen.findByRole("table");
      await user.click(rowButton("Audit Associate"));
      await waitFor(() => expect(screen.getByRole("heading", { name: "Audit Associate" })).toHaveFocus());
      expect(scrollIntoView).toHaveBeenCalledTimes(1);

      await user.click(screen.getByRole("button", { name: "Back to the list" }));
      expect(rowButton("Audit Associate")).toHaveFocus();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("records today's local date when a job moves to Applied, keeps it open, then asks which resume was sent", async () => {
    vi.mocked(api.updateApplication).mockResolvedValue({ ...jobs[0], applicationStatus: "APPLIED", appliedAt: `${localToday()}T00:00:00.000Z` });
    const { user } = renderWithProviders(<JobsPage />, { route: "/app/jobs?stage=SAVED" });
    await screen.findByRole("complementary", { name: "Senior Accountant" });

    await user.selectOptions(screen.getByLabelText("Stage"), "APPLIED");

    expect(api.updateApplication).toHaveBeenCalledWith("job-saved", { status: "APPLIED", appliedAt: localToday() });
    expect(await screen.findByText(/Which resume did you send\?/)).toBeInTheDocument();
    // It left the Saved list, but its details stay open.
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(details("Senior Accountant").getByLabelText("Applied on")).toHaveValue(localToday());
  });

  it("keeps unsaved notes when another job is opened, and saves them", async () => {
    vi.mocked(api.updateApplication).mockImplementation(async (_, input) => ({ ...jobs[1], applicationNotes: input.notes }));
    const { user } = renderWithProviders(<JobsPage />);
    await screen.findByRole("complementary", { name: "Finance Analyst" });
    expect(screen.getByRole("button", { name: "Save details" })).toBeDisabled();

    await user.type(screen.getByLabelText("Notes"), "Ask about hours");
    await user.click(rowButton("Audit Associate"));
    expect(screen.getByLabelText("Notes")).toHaveValue("");
    await user.click(rowButton("Finance Analyst"));
    expect(screen.getByLabelText("Notes")).toHaveValue("Ask about hours");
    expect(screen.getByText("Not saved yet.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save details" }));
    expect(api.updateApplication).toHaveBeenCalledWith("job-overdue", { appliedAt: "2026-11-03", followUpAt: "2020-01-01", notes: "Ask about hours" });
    expect(await screen.findByText("Saved.")).toBeInTheDocument();
  });

  it("brings unsaved details back after leaving the page, until they are saved", async () => {
    vi.mocked(api.updateApplication).mockImplementation(async (_, input) => ({ ...jobs[1], applicationNotes: input.notes }));
    const first = renderWithProviders(<JobsPage />);
    await first.user.type(await screen.findByLabelText("Notes"), "Ask about hours");
    first.unmount();

    const { user } = renderWithProviders(<JobsPage />);
    expect(await screen.findByLabelText("Notes")).toHaveValue("Ask about hours");
    expect(screen.getByText("Not saved yet.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save details" }));
    expect(await screen.findByText("Saved.")).toBeInTheDocument();
    expect(localStorage.length).toBe(0);
  });

  it("goes back to the saved details when the changes are discarded", async () => {
    const { user } = renderWithProviders(<JobsPage />);
    await user.type(await screen.findByLabelText("Notes"), "Ask about hours");
    await user.click(screen.getByRole("button", { name: "Discard changes" }));
    const dialog = await screen.findByRole("dialog", { name: "Discard your changes?" });
    await user.click(within(dialog).getByRole("button", { name: "Discard changes" }));

    expect(screen.getByLabelText("Notes")).toHaveValue("");
    expect(screen.queryByText("Not saved yet.")).not.toBeInTheDocument();
    expect(localStorage.length).toBe(0);
  });

  it("keeps nothing once a field is back to its saved value", async () => {
    const { user } = renderWithProviders(<JobsPage />);
    const notes = await screen.findByLabelText("Notes");
    await user.type(notes, "A");
    expect(localStorage.length).toBe(1);
    await user.clear(notes);
    expect(localStorage.length).toBe(0);
  });

  it("removes a job only after confirming", async () => {
    vi.mocked(api.deleteJob).mockReset();
    vi.mocked(api.deleteJob).mockResolvedValue(undefined as never);
    const { user } = renderWithProviders(<JobsPage />);
    await user.click(await screen.findByRole("button", { name: "Remove this job" }));
    expect(api.deleteJob).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Remove job", hidden: true }));
    expect(api.deleteJob).toHaveBeenCalledWith("job-overdue");
  });
});
