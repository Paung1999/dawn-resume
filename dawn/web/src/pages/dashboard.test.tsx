import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { renderWithProviders } from "@/test/render";
import { AppShell } from "@/components/app-shell";
import { DashboardPage } from "@/pages/dashboard";
import { api } from "@/lib/api";

const auth = vi.hoisted(() => ({ user: { id: "user-1", email: "mya@example.com", name: "Mya Thandar" }, logout: vi.fn() }));
vi.mock("@/lib/auth", () => ({ useAuth: () => auth }));
const theme = vi.hoisted(() => ({ preference: "system", resolved: "light", setPreference: vi.fn() }));
vi.mock("@/lib/theme", async (importOriginal) => ({ ...await importOriginal<typeof import("@/lib/theme")>(), useTheme: () => theme }));
vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return { ...actual, api: { listJobs: vi.fn(), listAnalyses: vi.fn(), listBuilderResumes: vi.fn(), listResumes: vi.fn(), getBuilderResume: vi.fn() } };
});

// jsdom has no IntersectionObserver, which resume previews use to load when they come near the screen.
vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });

const app = (
  <Routes>
    <Route element={<AppShell />}>
      <Route path="/app" element={<DashboardPage />} />
      <Route path="/app/settings" element={<p>Settings page</p>} />
      <Route path="/app/analyses" element={<p>History page</p>} />
      <Route path="/app/resumes/:id/build/:stage" element={<p>Builder page</p>} />
    </Route>
    <Route path="/login" element={<p>Signed out</p>} />
  </Routes>
);

beforeEach(() => {
  auth.logout.mockReset().mockResolvedValue(undefined);
  vi.mocked(api.listJobs).mockResolvedValue([]);
  vi.mocked(api.listAnalyses).mockResolvedValue([]);
  vi.mocked(api.listBuilderResumes).mockResolvedValue([]);
  vi.mocked(api.listResumes).mockResolvedValue([]);
});

describe("Overview", () => {
  it("names the job and resume in recent checks, and shows a status until there is a score", async () => {
    const base = { resumeId: "cmresume0001", jobDescriptionId: "cmjob0000001", createdAt: "2026-12-27T10:00:00Z", resume: { name: "Backend resume", sourceType: "BUILDER" }, resumeVersion: { versionNumber: 2 } };
    vi.mocked(api.listAnalyses).mockResolvedValue([
      { ...base, id: "one", status: "COMPLETED", overallScore: 79, jobDescription: { title: "Senior Backend Engineer", company: "Marlow Freight" } },
      { ...base, id: "two", status: "FAILED", jobDescription: { title: "Platform Engineer", company: null } }
    ] as never);
    renderWithProviders(app, { route: "/app" });

    const first = (await screen.findByRole("link", { name: "Senior Backend Engineer" })).closest("tr")!;
    expect(first).toHaveTextContent("Marlow Freight");
    expect(first).toHaveTextContent("Backend resume, version 2");
    expect(first).toHaveTextContent("79");
    expect(screen.getByRole("link", { name: "Platform Engineer" }).closest("tr")).toHaveTextContent("Failed");
    expect(screen.queryByText(/cmresume/)).not.toBeInTheDocument();
  });

  it("gives a new user one thing to do next", async () => {
    renderWithProviders(app, { route: "/app" });
    const next = within(await screen.findByRole("region", { name: "Do next" }));
    expect(next.getAllByRole("listitem")).toHaveLength(1);
    expect(next.getByRole("heading", { name: "Make your first resume" })).toBeInTheDocument();
    expect(next.getByRole("link", { name: "Get started" })).toHaveAttribute("href", "/app/resumes/new");
  });

  it("counts an uploaded resume as having one", async () => {
    vi.mocked(api.listResumes).mockResolvedValue([{ id: "u1", name: "mya.pdf", updatedAt: "2026-01-02T10:00:00Z" }] as never);
    renderWithProviders(app, { route: "/app" });
    expect(await screen.findByRole("heading", { name: "Check your resume against a job" })).toBeInTheDocument();
  });

  it("doesn't guess a next step when a list can't be loaded", async () => {
    vi.mocked(api.listBuilderResumes).mockRejectedValue(new Error("offline"));
    renderWithProviders(app, { route: "/app" });
    expect(await screen.findByText("Could not load your resumes.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Do next" })).not.toBeInTheDocument();
  });

  it("says how many follow-ups are due under the greeting", async () => {
    const job = { id: "j", title: "Clerk", company: "Lotus Bank", applicationStatus: "APPLIED", followUpAt: "2020-01-01T00:00:00.000Z" };
    vi.mocked(api.listJobs).mockResolvedValue([job, { ...job, id: "k" }] as never);
    renderWithProviders(app, { route: "/app" });
    expect(await screen.findByText("Two follow-ups are due.")).toBeInTheDocument();
  });

  it("links each resume to editing and checking it", async () => {
    vi.mocked(api.listBuilderResumes).mockResolvedValue([{ id: "r1", name: "Backend resume", updatedAt: "2026-01-02T10:00:00Z", templateKey: "timeline" }] as never);
    renderWithProviders(app, { route: "/app" });
    expect(await screen.findByRole("link", { name: "Edit Backend resume" })).toHaveAttribute("href", "/app/resumes/r1/build/heading");
    expect(screen.getByRole("link", { name: "Check Backend resume" })).toHaveAttribute("href", "/app/check?resumeId=r1");
  });

  it("searches and sorts a long list of resumes once it is open", async () => {
    const names = ["Teacher", "Nurse", "Accountant", "Designer", "Accountant 2", "Driver", "Chef"];
    vi.mocked(api.listBuilderResumes).mockResolvedValue(names.map((name, index) => ({ id: name, name, updatedAt: `2026-01-1${7 - index}T10:00:00Z`, templateKey: "classic" })) as never);
    const { user } = renderWithProviders(app, { route: "/app" });
    const region = within(await screen.findByRole("region", { name: "Your resumes" }));
    const shown = () => region.queryAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
    await user.click(await region.findByRole("button", { name: "See all 7" }));
    expect(shown()).toEqual(names);

    const search = region.getByRole("searchbox", { name: "Search by name or template" });
    await user.type(search, "account");
    expect(shown()).toEqual(["Accountant", "Accountant 2"]);
    expect(region.getByRole("status")).toHaveTextContent("2 of 7 resumes");

    await user.type(search, "x");
    expect(shown()).toEqual([]);
    expect(region.getByRole("status")).toHaveTextContent("No resumes match “accountx”.");
    await user.click(region.getByRole("button", { name: "Clear search" }));
    expect(search).toHaveFocus();
    expect(shown()).toHaveLength(7);

    await user.selectOptions(region.getByRole("combobox", { name: "Sort by" }), "Name, A to Z");
    expect(shown().slice(0, 3)).toEqual(["Accountant", "Accountant 2", "Chef"]);

    // Closing the list goes back to the latest three.
    await user.click(region.getByRole("button", { name: "Show fewer" }));
    expect(shown()).toEqual(names.slice(0, 3));
    expect(region.queryByRole("searchbox")).not.toBeInTheDocument();
  });

  it("leaves search out of a list that is quick to look through", async () => {
    vi.mocked(api.listBuilderResumes).mockResolvedValue(["A", "B", "C", "D"].map((name) => ({ id: name, name, updatedAt: "2026-01-02T10:00:00Z" })) as never);
    const { user } = renderWithProviders(app, { route: "/app" });
    await user.click(await screen.findByRole("button", { name: "See all 4" }));
    expect(screen.getByRole("heading", { name: "D" })).toBeInTheDocument();
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
  });
});

describe("App header", () => {
  it("marks the current section, including pages under Checks", () => {
    renderWithProviders(app, { route: "/app/analyses" });
    const main = within(screen.getByRole("navigation", { name: "Main" }));
    expect(main.getByRole("link", { name: "Checks" })).toHaveAttribute("aria-current", "page");
    expect(main.getByRole("link", { name: "Overview" })).not.toHaveAttribute("aria-current");
  });

  it("opens settings from the account menu, and Escape closes it", async () => {
    const { user } = renderWithProviders(app, { route: "/app" });
    const button = screen.getByRole("button", { name: "Account menu for Mya Thandar" });
    await user.click(button);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("link", { name: "Settings" })).not.toBeInTheDocument();
    expect(button).toHaveFocus();

    await user.click(button);
    await user.click(screen.getByRole("link", { name: "Settings" }));
    expect(screen.getByText("Settings page")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign out" })).not.toBeInTheDocument();
  });

  it("changes the theme from the account menu, which stays open", async () => {
    const { user } = renderWithProviders(app, { route: "/app" });
    await user.click(screen.getByRole("button", { name: "Account menu for Mya Thandar" }));
    await user.click(screen.getByRole("button", { name: "Theme" }));
    expect(screen.getByRole("button", { name: "System" })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "Dark" }));
    expect(theme.setPreference).toHaveBeenCalledWith("dark");
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });

  it("asks before signing out", async () => {
    const { user } = renderWithProviders(app, { route: "/app" });
    const button = screen.getByRole("button", { name: "Account menu for Mya Thandar" });
    await user.click(button);
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    await user.click(within(screen.getByRole("dialog", { name: "Sign out of dawn?" })).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(button).toHaveFocus();
    expect(auth.logout).not.toHaveBeenCalled();

    await user.click(button);
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Sign out" }));
    expect(await screen.findByText("Signed out")).toBeInTheDocument();
    expect(auth.logout).toHaveBeenCalledOnce();
  });

  it("leaves the top bar to the builder on its steps", () => {
    renderWithProviders(app, { route: "/app/resumes/r1/build/heading" });
    expect(screen.getByText("Builder page")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Main" })).not.toBeInTheDocument();
  });
});
