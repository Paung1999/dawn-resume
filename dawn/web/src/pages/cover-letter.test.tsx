import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen, within } from "@testing-library/react";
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

describe("Cover letter unsaved writing", () => {
  const saveAs = (body: string) => ({ id: "letter-1", body, resumeId: "resume-1", updatedAt: "2026-11-21T09:00:00.000Z" });

  it("brings unsaved text back after leaving the page, until it is saved", async () => {
    vi.mocked(api.saveCoverLetter).mockImplementation(async (_, input) => saveAs(input.body));
    const first = renderPage();
    await first.user.type(await screen.findByLabelText("Letter"), " More.");
    first.unmount();

    const second = renderPage();
    expect(await screen.findByLabelText("Letter")).toHaveValue(`${savedBody} More.`);
    expect(screen.getByText(/Your unsaved changes from last time are here/)).toBeInTheDocument();
    await second.user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText(/· Saved/)).toBeInTheDocument();
    expect(screen.queryByText(/Your unsaved changes from last time/)).not.toBeInTheDocument();
    expect(localStorage.length).toBe(0);
  });

  it("goes back to the saved letter when the changes are discarded", async () => {
    const { user } = renderPage();
    await user.type(await screen.findByLabelText("Letter"), " More.");
    await user.click(screen.getByRole("button", { name: "Discard changes" }));
    const dialog = await screen.findByRole("dialog", { name: "Discard your changes?" });
    expect(screen.getByLabelText("Letter")).toHaveValue(`${savedBody} More.`);

    await user.click(within(dialog).getByRole("button", { name: "Discard changes" }));
    expect(screen.getByLabelText("Letter")).toHaveValue(savedBody);
    expect(screen.queryByRole("button", { name: "Discard changes" })).not.toBeInTheDocument();
    expect(localStorage.length).toBe(0);
  });

  it("keeps what is typed while an earlier version is saving", async () => {
    let finish = (_: ReturnType<typeof saveAs>) => {};
    vi.mocked(api.saveCoverLetter).mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    const { user } = renderPage();
    const letter = await screen.findByLabelText("Letter");
    await user.type(letter, " One.");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await user.type(letter, " Two.");
    await act(async () => finish(saveAs(`${savedBody} One.`)));

    expect(letter).toHaveValue(`${savedBody} One. Two.`);
    expect(screen.getByText(/· Unsaved changes/)).toBeInTheDocument();
    expect(localStorage.length).toBe(1);
  });

  it("shows the new text to someone who left while it was saving", async () => {
    let finish = (_: ReturnType<typeof saveAs>) => {};
    vi.mocked(api.saveCoverLetter).mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    const { user, unmount, queryClient } = renderPage();
    await user.type(await screen.findByLabelText("Letter"), " One.");
    await user.click(screen.getByRole("button", { name: "Save" }));
    unmount();
    await act(async () => finish(saveAs(`${savedBody} One.`)));

    expect(queryClient.getQueryData(["cover-letter", "job-1"])).toMatchObject({ letter: { body: `${savedBody} One.` } });
    expect(localStorage.length).toBe(0);
  });

  it("doesn't call a new, empty letter unsaved", async () => {
    renderPage(null);
    await screen.findByLabelText("Letter");
    expect(screen.queryByText(/Unsaved changes/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Discard changes" })).not.toBeInTheDocument();
  });
});
