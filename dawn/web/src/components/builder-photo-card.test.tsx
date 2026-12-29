import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { BuilderPhotoCard } from "@/components/builder-photo-card";
import { api } from "@/lib/api";
import { PhotoFileError, preparePhotoFile } from "@/lib/resume-photo";
import { renderWithProviders } from "@/test/render";

vi.mock("@/lib/resume-photo", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/resume-photo")>(),
  // The real one needs a canvas, which the simulated browser doesn't have.
  preparePhotoFile: vi.fn()
}));

const prepared = new Blob(["prepared"], { type: "image/jpeg" });
const chosenFile = () => new File(["original"], "me.png", { type: "image/png" });

beforeEach(() => {
  vi.mocked(preparePhotoFile).mockReset().mockResolvedValue(prepared);
  // The simulated browser has no object URLs either.
  URL.createObjectURL = vi.fn(() => "blob:photo");
  URL.revokeObjectURL = vi.fn();
});

describe("Builder profile photo card", () => {
  it("prepares and uploads a chosen photo, then offers to replace or remove it", async () => {
    vi.spyOn(api, "getBuilderPhoto").mockResolvedValue(null);
    const upload = vi.spyOn(api, "uploadBuilderPhoto").mockResolvedValue({ updatedAt: "2026-11-29T00:00:00.000Z", sizeBytes: 8 });
    const { user, container } = renderWithProviders(<BuilderPhotoCard resumeId="resume-1" templateKey="sidebar" />);

    expect(await screen.findByRole("button", { name: "Upload photo" })).toBeInTheDocument();
    expect(screen.getByText(/Shown by the templates marked Photo: .*Sidebar/)).toBeInTheDocument();
    await user.upload(container.querySelector<HTMLInputElement>("#builder-photo-input")!, chosenFile());

    await waitFor(() => expect(upload).toHaveBeenCalledWith("resume-1", prepared));
    expect(preparePhotoFile).toHaveBeenCalledWith(expect.objectContaining({ name: "me.png" }));
    expect(await screen.findByRole("button", { name: "Replace photo" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Your profile photo" })).toHaveAttribute("src", "blob:photo");
  });

  it("removes the photo", async () => {
    vi.spyOn(api, "getBuilderPhoto").mockResolvedValue(new Blob(["photo"], { type: "image/jpeg" }));
    const remove = vi.spyOn(api, "deleteBuilderPhoto").mockResolvedValue(undefined);
    const { user } = renderWithProviders(<BuilderPhotoCard resumeId="resume-1" templateKey="sidebar" />);

    await user.click(await screen.findByRole("button", { name: "Remove" }));

    expect(remove).toHaveBeenCalledWith("resume-1");
    expect(await screen.findByRole("button", { name: "Upload photo" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove" })).not.toBeInTheDocument();
  });

  it("explains why a chosen file can't be used and uploads nothing", async () => {
    vi.spyOn(api, "getBuilderPhoto").mockResolvedValue(null);
    const upload = vi.spyOn(api, "uploadBuilderPhoto");
    vi.mocked(preparePhotoFile).mockRejectedValue(new PhotoFileError("Choose a JPEG, PNG, or WebP image."));
    const { user, container } = renderWithProviders(<BuilderPhotoCard resumeId="resume-1" templateKey="sidebar" />);

    await screen.findByRole("button", { name: "Upload photo" });
    await user.upload(container.querySelector<HTMLInputElement>("#builder-photo-input")!, chosenFile());

    expect(await screen.findByRole("alert")).toHaveTextContent("Choose a JPEG, PNG, or WebP image.");
    expect(screen.getByRole("button", { name: "Upload photo" })).toHaveAccessibleDescription("Choose a JPEG, PNG, or WebP image.");
    expect(upload).not.toHaveBeenCalled();
  });

  it("points out when the current template doesn't show the photo", async () => {
    vi.spyOn(api, "getBuilderPhoto").mockResolvedValue(new Blob(["photo"], { type: "image/jpeg" }));
    renderWithProviders(<BuilderPhotoCard resumeId="resume-1" templateKey="classic" />);

    expect(await screen.findByText(/Your current template, Classic, doesn't show a photo/)).toBeInTheDocument();
  });
});
