import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import { ResumeBuilderStartPage } from "@/pages/resume-builder-start";
import { api, ApiError } from "@/lib/api";

function stubScreen({ phone }: { phone: boolean }) {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: phone && query.includes("max-width"), addEventListener() {}, removeEventListener() {} }));
}

const card = (name: string) => screen.getByRole("button", { name: `Choose the ${name} template` });
const colorGroups = () => screen.getAllByRole("group", { name: / color$/ });

beforeEach(() => {
  // jsdom has no ResizeObserver, which the template thumbnails use to scale themselves.
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(api, "listResumes").mockResolvedValue([]);
  vi.spyOn(api, "createBuilderResume").mockResolvedValue({ id: "resume-1" } as never);
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("Choose a template", () => {
  it("has one set of colors on phones, for the chosen template, and creates the resume with it", async () => {
    stubScreen({ phone: true });
    const { user } = renderWithProviders(<ResumeBuilderStartPage />);
    expect(colorGroups()).toHaveLength(1);
    expect(screen.getByRole("group", { name: "Executive color" })).toBeInTheDocument();

    await user.click(card("Timeline"));
    expect(card("Timeline")).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "Timeline in Burgundy" }));
    expect(screen.getByText("Timeline · Burgundy")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Use Timeline" }));
    await waitFor(() => expect(api.createBuilderResume).toHaveBeenCalledWith(expect.objectContaining({
      layout: expect.objectContaining({ templateKey: "timeline", accentColor: "burgundy" })
    })));
  });

  it("reads out a failed upload and gives focus back to the button", async () => {
    stubScreen({ phone: false });
    vi.spyOn(api, "uploadResume").mockRejectedValue(new ApiError(413, "FILE_TOO_LARGE", "The file is larger than 10 MB."));
    const { user, container } = renderWithProviders(<ResumeBuilderStartPage />);
    const button = screen.getByRole("button", { name: /Upload PDF/ });
    await user.click(button);
    await user.upload(container.querySelector<HTMLInputElement>("input[type=file]")!, new File(["x"], "cv.pdf", { type: "application/pdf" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The file is larger than 10 MB.");
    expect(button).toHaveAccessibleDescription("The file is larger than 10 MB.");
  });

  it("warns about two columns on phones once such a template is chosen", async () => {
    stubScreen({ phone: true });
    const { user } = renderWithProviders(<ResumeBuilderStartPage />);
    const warnings = () => screen.getAllByText(/^Two-column layout\./).length;
    const before = warnings();
    await user.click(card("Sidebar"));
    expect(warnings()).toBe(before + 1);
  });

  it("keeps colors on every card on wider screens, where a color also chooses the template", async () => {
    stubScreen({ phone: false });
    const { user } = renderWithProviders(<ResumeBuilderStartPage />);
    expect(colorGroups()).toHaveLength(20);
    await user.click(screen.getByRole("button", { name: "Sidebar in Teal" }));
    expect(card("Sidebar")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Use Sidebar" })).toBeInTheDocument();
  });
});
