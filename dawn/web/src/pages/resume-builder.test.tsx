import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import { ResumeBuilderPage } from "@/pages/resume-builder";
import { api } from "@/lib/api";
import { findExample, resumeFromExample } from "@/lib/example-resumes";
import type { BuilderContent, BuilderLayout, BuilderResumeHealth } from "@/lib/types";

const content: BuilderContent = {
  contact: { name: "Mya Thandar", email: "mya@example.com", phone: "+95 9 123 456 789", headline: "Accountant", country: "Myanmar" },
  summary: "Accountant with seven years in month-end close.",
  education: [{ id: "edu-1", degree: "Bachelor of Commerce", institution: "Yangon University" }],
  experience: [
    { id: "exp-1", title: "Senior Accountant", employer: "Golden Lotus", current: true, bullets: ["Closed the books in four days"] },
    { id: "exp-2", title: "Junior Accountant", employer: "Blue River", endDate: "2019", bullets: [] }
  ],
  skills: [{ id: "skills-1", category: "Accounting", items: ["IFRS"] }],
  projects: [], certifications: [], awards: [], languages: [], customSections: []
};
const layout: BuilderLayout = {
  templateKey: "classic", accentColor: "slate", typographyKey: "inter", boldBody: false, densityKey: "comfortable",
  sectionSpacing: 16, paragraphSpacing: 4, lineSpacing: 1.35, pageMargin: { top: 18, bottom: 18, left: 16, right: 16 },
  spellcheckLanguage: "en-US", ignoredSpellcheckRules: [], spellcheckDictionaryWords: [],
  sectionOrder: ["summary", "experience", "education", "skills"], atsSafe: true, showPhoto: true
};
const health = {
  overallScore: 81, reviewState: "not_run",
  documentSynopsis: { score: 80 }, dataIdentification: { score: 85 }, lexicalAnalysis: { score: 79 }, semanticAnalysis: { score: 70 },
  recommendations: [{ id: "r1", title: "Add numbers.", severity: "high", section: "experience", suggestedAction: "Say how much." }]
} as unknown as BuilderResumeHealth;

function openStep(step: string, changes: Partial<BuilderContent> = {}, layoutChanges: Partial<BuilderLayout> = {}) {
  const resume = { id: "resume-1", name: "Accounting resume", content: { ...content, ...changes }, layout: { ...layout, ...layoutChanges }, updatedAt: "2026-12-01T09:00:00.000Z" };
  vi.spyOn(api, "getBuilderResume").mockResolvedValue(resume as never);
  return renderWithProviders(<ResumeBuilderPage />, { route: `/app/resumes/resume-1/build/${step}`, path: "/app/resumes/:resumeId/build/:stage" });
}

/** Answers only the width question; other queries, such as reduced motion, don't match. */
function stubScreen({ wide }: { wide: boolean }) {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: wide && query.includes("min-width"), addEventListener() {}, removeEventListener() {} }));
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("scrollTo", vi.fn());
  stubScreen({ wide: true });
  Element.prototype.scrollIntoView = vi.fn();
  window.localStorage.clear();
  vi.spyOn(api, "getBuilderResumeHealth").mockResolvedValue(health);
  vi.spyOn(api, "getBuilderPhoto").mockResolvedValue(null as never);
  vi.spyOn(api, "validateBuilderResume").mockResolvedValue({ issues: [] });
  vi.spyOn(api, "updateBuilderResume").mockImplementation(async (id, input) => ({ id, ...input, updatedAt: "2026-12-02T09:00:00.000Z" }) as never);
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("Hints from an example", () => {
  const started = resumeFromExample(findExample("accountant")!);
  const saved = () => JSON.stringify(vi.mocked(api.updateBuilderResume).mock.calls);

  it("shows them in empty lines only, and never saves them", async () => {
    const { user } = openStep("experience", started.content, started.layout);
    const second = await screen.findByLabelText("Line 2");
    expect(second).toHaveAttribute("placeholder", "How many accounts you reconcile, and their size.");
    expect(second).toHaveValue("");

    await user.type(second, "Reconciled 9 accounts");
    await waitFor(() => expect(saved()).toContain("Reconciled 9 accounts"), { timeout: 4000 });
    expect(saved()).not.toContain("How many accounts");
    expect(within(screen.getByRole("region", { name: "Resume preview" })).queryByText(/How many accounts/)).not.toBeInTheDocument();
  });

  it("shows them on Skills and Summary, with nothing to fix yet", async () => {
    openStep("skills", started.content, started.layout);
    expect((await screen.findAllByLabelText("Skills"))[1]).toHaveAttribute("placeholder", "Only programs you have used at work or in training.");
    expect(within(screen.getByRole("navigation", { name: "Resume steps" })).getByRole("link", { name: "Skills" })).toBeInTheDocument();
  });

  it("puts a suggested line in the first empty place and keeps the rest", async () => {
    vi.spyOn(api, "getBuilderExperienceSuggestions").mockResolvedValue({ suggestions: [{ id: "s", text: "Closed the books monthly.", rationale: "Common." }] } as never);
    const { user } = openStep("experience", started.content, started.layout);
    await user.click(await screen.findByRole("button", { name: "Suggest a line" }));
    await user.click(await screen.findByRole("button", { name: "Yes, add it" }));
    expect(screen.getByLabelText("Line 1")).toHaveValue("Closed the books monthly.");
    expect(screen.getByLabelText("Line 4")).toHaveAttribute("placeholder", "Who you trained or helped, and what they can do now.");
  });
});

describe("Builder steps", () => {
  it("adds a ready-made section once, with guidance that is not saved", async () => {
    const { user } = openStep("additional");
    await user.click(await screen.findByRole("button", { name: "Add Volunteering" }));
    expect(screen.queryByRole("button", { name: "Add Volunteering" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Section title")).toHaveValue("Volunteering");
    await user.type(screen.getByPlaceholderText("Your role"), "Library helper");
    await waitFor(() => expect(JSON.stringify(vi.mocked(api.updateBuilderResume).mock.calls)).toContain("Library helper"), { timeout: 4000 });
    const [, saved] = vi.mocked(api.updateBuilderResume).mock.calls.at(-1)!;
    expect(saved.content!.customSections).toEqual([expect.objectContaining({ title: "Volunteering", entries: [expect.objectContaining({ title: "Library helper", bullets: [] })] })]);
    expect(saved.layout!.sectionOrder).toContain(`custom:${saved.content!.customSections![0]!.id}`);
  });

  it("counts what to fix on each step that has been started", async () => {
    openStep("heading", { contact: { ...content.contact, phone: "" }, experience: [{ id: "exp-1", title: "Accountant" }], summary: "" });

    const steps = within(await screen.findByRole("navigation", { name: "Resume steps" }));
    expect(steps.getByRole("link", { name: /Heading/ })).toHaveTextContent("1 to fix");
    expect(steps.getByRole("link", { name: /Heading/ })).toHaveAttribute("aria-current", "step");
    expect(steps.getByRole("link", { name: /Experience/ })).toHaveTextContent("1 to fix");
    expect(steps.getByRole("link", { name: "Summary" })).toBeInTheDocument();
  });

  it("explains what is missing instead of moving on", async () => {
    const { user } = openStep("heading", { contact: { ...content.contact, name: "" } });

    await user.click(await screen.findByRole("button", { name: "Next: Education" }));
    expect(screen.getByText("Before you go on:").parentElement).toHaveTextContent("Enter your full name.");

    await user.type(screen.getByLabelText(/Full name/), "Mya");
    await user.click(screen.getByRole("button", { name: "Next: Education" }));
    expect(await screen.findByRole("heading", { name: "Education", level: 1 })).toBeInTheDocument();
    expect(api.updateBuilderResume).toHaveBeenCalled();
  });

  it("opens the entry with something missing and moves to its field", async () => {
    const { user } = openStep("experience", { experience: [content.experience[0], { ...content.experience[1], employer: "" }] });
    expect(await screen.findByRole("button", { name: "Edit Junior Accountant" })).toHaveAccessibleDescription("Add the employer.");
    await user.click(screen.getByRole("button", { name: "Next: Skills" }));

    await waitFor(() => expect(screen.getByLabelText("Employer")).toHaveFocus());
    const employer = screen.getByLabelText("Employer");
    expect(employer).toBeInvalid();
    expect(employer).toHaveAccessibleDescription("Add the employer.");
    await user.type(employer, "B");
    expect(employer).not.toHaveAttribute("aria-invalid");
  });

  it("shows a short summary's problem at the field", async () => {
    const { user } = openStep("summary", { summary: "Too short." });
    await user.click(await screen.findByRole("button", { name: "Next: Finish" }));
    await waitFor(() => expect(screen.getByLabelText("Your summary")).toHaveFocus());
    expect(screen.getByLabelText("Your summary")).toHaveAccessibleDescription("Write a summary of at least 20 characters.");
  });

  it("opens one job at a time and asks before deleting one", async () => {
    const { user } = openStep("experience");

    expect(await screen.findByLabelText("Job title")).toHaveValue("Senior Accountant");
    await user.click(screen.getByRole("button", { name: "Edit Junior Accountant" }));
    expect(screen.getByLabelText("Job title")).toHaveValue("Junior Accountant");
    await user.click(screen.getByRole("button", { name: "Delete job" }));
    const dialog = within(screen.getByRole("dialog", { name: "Delete Junior Accountant?" }));
    await user.click(dialog.getByRole("button", { name: /^(Delete|Confirm)/ }));
    expect(screen.queryByRole("button", { name: "Edit Junior Accountant" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit Senior Accountant" })).toBeInTheDocument();
  });

  it("adds a suggested line only when the user says yes", async () => {
    vi.spyOn(api, "getBuilderExperienceSuggestions").mockResolvedValue({ suggestions: [{ id: "a", text: "Prepared tax filings", rationale: "Common work." }, { id: "b", text: "Trained new staff", rationale: "Common work." }] } as never);
    const { user } = openStep("experience");

    await user.click(await screen.findByRole("button", { name: "Suggest a line" }));
    expect(await screen.findByText("1 of 2")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "No thanks" }));
    await user.click(screen.getByRole("button", { name: "Yes, add it" }));
    expect(screen.getByLabelText("Line 2")).toHaveValue("Trained new staff");
    expect(screen.queryByDisplayValue("Prepared tax filings")).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Suggested line" })).not.toBeInTheDocument();
  });

  it("puts the old summary back on Undo", async () => {
    vi.spyOn(api, "getBuilderSummarySuggestions").mockResolvedValue({ drafts: [{ id: "a", title: "Direct", text: "A new draft of the summary.", rationale: "From your jobs." }] } as never);
    const { user } = openStep("summary");

    await user.click(await screen.findByRole("button", { name: "Suggest a summary" }));
    await user.click(await screen.findByRole("button", { name: "Use this draft: Direct" }));
    expect(screen.getByLabelText("Your summary")).toHaveValue("A new draft of the summary.");
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByLabelText("Your summary")).toHaveValue(content.summary);
  });

  it("says so when a save fails, and tries again", async () => {
    vi.mocked(api.updateBuilderResume).mockRejectedValueOnce(new Error("down"));
    const { user } = openStep("summary");

    await user.type(await screen.findByLabelText("Your summary"), " More.");
    await user.click(screen.getByRole("link", { name: "Skills" }));
    expect(await screen.findByText("Not saved")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Saved")).toBeInTheDocument();
  });

  it("offers another try when the resume cannot be loaded", async () => {
    vi.spyOn(api, "getBuilderResume").mockRejectedValue(new Error("down"));
    renderWithProviders(<ResumeBuilderPage />, { route: "/app/resumes/resume-1/build/heading", path: "/app/resumes/:resumeId/build/:stage" });

    expect(await screen.findByRole("heading", { name: "This resume could not be loaded" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});

describe("Finish", () => {
  it("lists missing fields with the server's findings and leads to the field", async () => {
    vi.mocked(api.validateBuilderResume).mockResolvedValue({ issues: [{ id: "w", severity: "warning", rule: "x", message: "This line repeats the job title.", location: { step: "experience", entryId: "exp-1", field: "bullets[0]" } }] });
    const { user } = openStep("finalize", { contact: { ...content.contact, phone: "" } });

    expect(await screen.findByText(/One thing to fix\./)).toBeInTheDocument();
    expect(screen.getByText("This line repeats the job title.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Download" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Go to Heading" }));
    await waitFor(() => expect(screen.getByLabelText(/Phone/)).toHaveFocus());
  });

  it("puts the download before the preview and design on phones, and after them on wide screens", async () => {
    const order = () => [screen.getByRole("button", { name: "Download PDF" }), screen.getByRole("region", { name: "Resume preview" }), screen.getByRole("region", { name: "Design" })]
      .map((element, place) => ({ element, name: ["download", "preview", "design"][place] }))
      .sort((a, b) => a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)
      .map(({ name }) => name);

    stubScreen({ wide: false });
    const phone = openStep("finalize");
    await screen.findByRole("button", { name: "Download PDF" });
    expect(order()).toEqual(["download", "preview", "design"]);
    phone.unmount();

    stubScreen({ wide: true });
    openStep("finalize");
    await screen.findByRole("button", { name: "Download PDF" });
    expect(order()).toEqual(["design", "preview", "download"]);
  });

  it("asks before downloading with something to fix", async () => {
    vi.spyOn(api, "exportBuilderPdf").mockResolvedValue(new Blob(["pdf"]));
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: () => undefined }));
    const { user } = openStep("finalize", { summary: "Too short" });

    await screen.findByText(/One thing to fix\./);
    await user.click(screen.getByRole("button", { name: "Download PDF" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Download it anyway?" }));
    expect(api.exportBuilderPdf).not.toHaveBeenCalled();
    await user.click(dialog.getByRole("button", { name: "Download anyway" }));
    await waitFor(() => expect(api.exportBuilderPdf).toHaveBeenCalledWith("resume-1"));
  });

  it("says in plain words when the PDF could not be made", async () => {
    vi.spyOn(api, "exportBuilderPdf").mockRejectedValue(new TypeError("Failed to fetch"));
    const { user } = openStep("finalize");
    await waitFor(() => expect(screen.getByRole("button", { name: "Download PDF" })).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Download PDF" }));
    expect(await screen.findByText("Could not make your PDF. Check your internet connection and try again.")).toBeInTheDocument();
  });

  it("shows the health score, its biggest gain and saves a version", async () => {
    vi.spyOn(api, "createBuilderVersion").mockResolvedValue({ versionNumber: 3 } as never);
    const { user } = openStep("finalize");

    expect(await screen.findByRole("heading", { name: "Health 81 out of 100" })).toBeInTheDocument();
    expect(screen.getByText("70", { selector: "details span" })).toHaveTextContent("70/100");
    expect(screen.getByText(/Biggest gain: Add numbers\./)).toBeInTheDocument();
    expect(await screen.findByText(/nothing left to fix/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Your resume is ready" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save version" }));
    expect(await screen.findByText("Version 3 saved.")).toBeInTheDocument();
  });

  it("changes the template without opening the gallery", async () => {
    const { user } = openStep("finalize");
    await user.click(await screen.findByRole("button", { name: "Timeline" }));
    expect(screen.getByRole("button", { name: "Timeline" })).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(api.updateBuilderResume).toHaveBeenCalledWith("resume-1", expect.objectContaining({ layout: expect.objectContaining({ templateKey: "timeline" }) })), { timeout: 2500 });
  });

  it("saves a design change", async () => {
    const { user } = openStep("finalize");

    await user.click(await screen.findByRole("checkbox", { name: "Bold text" }));
    await waitFor(() => expect(api.updateBuilderResume).toHaveBeenCalledWith("resume-1", expect.objectContaining({ layout: expect.objectContaining({ boldBody: true }) })), { timeout: 2500 });
  });
});
