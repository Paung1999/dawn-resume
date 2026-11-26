import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import { JobsPage } from "@/pages/jobs";
import { api } from "@/lib/api";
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

const rowFor = (title: string) => screen.getByRole("heading", { name: title }).closest("li")!;

describe("Applications", () => {
  it("counts applications per stage, and the follow-ups filter shows only open ones that are due", async () => {
    const { user } = renderWithProviders(<JobsPage />);
    await screen.findByRole("heading", { name: "Senior Accountant" });

    const filters = within(screen.getByRole("group", { name: "Filter applications by stage" }));
    for (const name of ["All 4", "Saved 1", "Applied 1", "Interview 1", "Offer 0", "Closed 1", "Follow-ups due 1"]) {
      expect(filters.getByRole("button", { name })).toBeInTheDocument();
    }

    await user.click(filters.getByRole("button", { name: "Follow-ups due 1" }));
    const list = within(screen.getByRole("list", { name: "Follow-ups due applications" }));
    expect(list.getAllByRole("heading").map((heading) => heading.textContent)).toEqual(["Finance Analyst"]);
  });

  it("records today's local date when a job moves to Applied, then asks which resume was sent", async () => {
    const saved = jobs[0];
    vi.mocked(api.updateApplication).mockResolvedValue({ ...saved, applicationStatus: "APPLIED", appliedAt: `${localToday()}T00:00:00.000Z` });
    const { user } = renderWithProviders(<JobsPage />);
    await screen.findByRole("heading", { name: "Senior Accountant" });

    await user.selectOptions(screen.getByLabelText("Stage for Senior Accountant"), "APPLIED");

    expect(api.updateApplication).toHaveBeenCalledWith("job-saved", { status: "APPLIED", appliedAt: localToday() });
    expect(await screen.findByText(/Which resume did you send\?/)).toBeInTheDocument();
    expect(within(rowFor("Senior Accountant")).getByRole("button", { name: "Details" })).toHaveAttribute("aria-expanded", "true");
  });

  it("shows the Cover letter chip only on jobs that have a letter", async () => {
    renderWithProviders(<JobsPage />);
    await screen.findByRole("heading", { name: "Senior Accountant" });

    const chips = screen.getAllByRole("link", { name: "Cover letter" });
    expect(chips).toHaveLength(1);
    expect(rowFor("Senior Accountant")).toContainElement(chips[0]);
    expect(chips[0]).toHaveAttribute("href", "/app/jobs/job-saved/cover-letter");
  });
});
