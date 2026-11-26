import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import { CoverLetterPage } from "@/pages/cover-letter";
import { api } from "@/lib/api";

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    api: {
      getCoverLetter: vi.fn(), getCoverLetterSender: vi.fn(), draftCoverLetter: vi.fn(), saveCoverLetter: vi.fn(),
      deleteCoverLetter: vi.fn(), exportCoverLetterPdf: vi.fn(), listResumes: vi.fn(), listBuilderResumes: vi.fn()
    }
  };
});

const savedBody = "Dear hiring team,\n\nI would like to apply for the Senior Accountant role.";
const job = { id: "job-1", title: "Senior Accountant", company: "Lotus Bank" };

function renderPage(letterBody: string | null = savedBody) {
  vi.mocked(api.getCoverLetter).mockResolvedValue({
    job,
    suggestedResumeId: "resume-1",
    letter: letterBody === null ? null : { id: "letter-1", body: letterBody, resumeId: "resume-1", updatedAt: "2026-11-20T09:00:00.000Z" }
  });
  return renderWithProviders(<CoverLetterPage />, { route: "/app/jobs/job-1/cover-letter", path: "/app/jobs/:jobId/cover-letter" });
}

/** The simulated browser has no copy command; define one for the test that needs it. */
function stubCopyCommand(result: boolean) {
  const execCommand = vi.fn(() => result);
  Object.defineProperty(document, "execCommand", { value: execCommand, configurable: true, writable: true });
  return execCommand;
}

beforeEach(() => {
  vi.mocked(api.listResumes).mockResolvedValue([]);
  vi.mocked(api.listBuilderResumes).mockResolvedValue([{ id: "resume-1", name: "Accounting resume" }] as never);
  vi.mocked(api.getCoverLetterSender).mockResolvedValue({ name: "Mya Thandar", contactLine: "mya@example.com", typographyKey: "inter", accentColor: "navy" });
  vi.mocked(api.draftCoverLetter).mockReset();
});

describe("Cover letter copy", () => {
  it("copies the letter with the clipboard when the browser allows it", async () => {
    const { user } = renderPage();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    const execCommand = stubCopyCommand(true);

    await user.click(await screen.findByRole("button", { name: "Copy text" }));

    expect(writeText).toHaveBeenCalledWith(savedBody);
    expect(execCommand).not.toHaveBeenCalled();
    expect(await screen.findByRole("status")).toHaveTextContent("Copied.");
  });

  it("falls back to the copy command when the clipboard is blocked", async () => {
    const { user } = renderPage();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("NotAllowedError"));
    const execCommand = stubCopyCommand(true);

    await user.click(await screen.findByRole("button", { name: "Copy text" }));

    expect(execCommand).toHaveBeenCalledWith("copy");
    expect(await screen.findByRole("status")).toHaveTextContent("Copied.");
  });

  it("asks for Ctrl+C when both ways of copying fail, with the letter selected", async () => {
    const { user } = renderPage();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("NotAllowedError"));
    stubCopyCommand(false);

    await user.click(await screen.findByRole("button", { name: "Copy text" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("press Ctrl+C");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    const letter = screen.getByLabelText<HTMLTextAreaElement>("Letter");
    expect(letter).toHaveFocus();
    expect(letter.selectionEnd - letter.selectionStart).toBe(savedBody.length);
  });
});

describe("Cover letter drafting", () => {
  it("asks before replacing text the user wrote, and only drafts once they confirm", async () => {
    vi.mocked(api.draftCoverLetter).mockResolvedValue({ body: "A fresh draft.", source: "deterministic", removedSentences: 0 });
    const { user } = renderPage(null);
    const letter = await screen.findByLabelText("Letter");
    await screen.findByRole("option", { name: "Accounting resume" });

    await user.type(letter, "My own words.");
    await user.click(screen.getByRole("button", { name: "Draft with dawn" }));

    const dialog = await screen.findByRole("dialog", { name: "Replace your letter with a new draft?" });
    expect(api.draftCoverLetter).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("button", { name: "Replace with draft" }));

    expect(api.draftCoverLetter).toHaveBeenCalledWith("job-1", "resume-1");
    expect(await screen.findByDisplayValue("A fresh draft.")).toBeInTheDocument();
  });

  it("drafts straight away when the letter is empty", async () => {
    vi.mocked(api.draftCoverLetter).mockResolvedValue({ body: "A fresh draft.", source: "deterministic", removedSentences: 0 });
    const { user } = renderPage(null);
    await screen.findByRole("option", { name: "Accounting resume" });

    await user.click(screen.getByRole("button", { name: "Draft with dawn" }));

    expect(api.draftCoverLetter).toHaveBeenCalledWith("job-1", "resume-1");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
