import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import { ResumeImportPage } from "@/pages/resume-import";
import { api } from "@/lib/api";
import type { BuilderImportPreview } from "@/lib/types";

const data: BuilderImportPreview = {
  sourceResume: { id: "upload-1", name: "mya.pdf" },
  sourceText: "Mya Thandar",
  draft: {
    contact: { name: "Mya Thandar" }, summary: "Accountant.", education: [],
    experience: [
      { id: "exp-1", title: "Senior Accountant", employer: "Golden Lotus", bullets: ["Closed the books"] },
      { id: "exp-2", title: "Junior Accountant", employer: "Blue River", bullets: [] }
    ],
    skills: [], projects: [], certifications: [], awards: [], languages: [], customSections: []
  },
  unplaced: [], warnings: [], aiSections: [], source: "deterministic"
};

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(api, "previewBuilderImport").mockResolvedValue(data);
  vi.spyOn(api, "createBuilderResume").mockResolvedValue({ id: "resume-1" } as never);
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it("leaves out what is unticked, and opening the bullets doesn't untick a job", async () => {
  const { user } = renderWithProviders(<ResumeImportPage />, { route: "/app/resumes/import/upload-1", path: "/app/resumes/import/:sourceResumeId" });
  const first = await screen.findByRole("checkbox", { name: "Include Senior Accountant" });
  await user.click(screen.getByText("1 bullet"));
  expect(first).toBeChecked();

  // The label stretches over the whole row, which only a real browser can show.
  await user.click(screen.getByRole("checkbox", { name: "Include Junior Accountant" }).closest("label")!);
  expect(screen.getByRole("checkbox", { name: "Include Junior Accountant" })).not.toBeChecked();

  await user.click(screen.getByRole("button", { name: /Create Builder resume/ }));
  await waitFor(() => expect(api.createBuilderResume).toHaveBeenCalled());
  expect(vi.mocked(api.createBuilderResume).mock.calls[0][0]?.content?.experience?.map((entry) => entry.id)).toEqual(["exp-1"]);
});
