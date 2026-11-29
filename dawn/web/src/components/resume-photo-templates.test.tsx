import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { BuilderResumePaper } from "@/components/builder-resume-paper";
import { PLACEHOLDER_PHOTO_URL, ResumePhotoProvider } from "@/components/resume-primitives";
import { filterTemplates, TemplateThumbnail } from "@/components/template-gallery";
import { galleryTemplates, templateRegistry, type TemplateKey } from "@/lib/template-registry";
import { templateSamples } from "@/lib/template-samples";
import { DEFAULT_BUILDER_LAYOUT, type BuilderLayout } from "@/lib/types";

const photo = "data:image/jpeg;base64,AAAA";
const content = templateSamples.finance;
const layoutFor = (templateKey: TemplateKey, extra: Partial<BuilderLayout> = {}): BuilderLayout => ({ ...DEFAULT_BUILDER_LAYOUT, templateKey, ...extra });
const photoTemplateKeys = templateRegistry.filter((template) => template.supportsPhoto).map((template) => template.key as TemplateKey);

function renderPaper(layout: BuilderLayout, url: string | null = photo) {
  return render(<ResumePhotoProvider url={url}><BuilderResumePaper content={{ ...content }} layout={layout} /></ResumePhotoProvider>);
}

describe("profile photos in templates", () => {
  it.each(photoTemplateKeys)("%s shows the resume's photo", (key) => {
    renderPaper(layoutFor(key));
    expect(screen.getByRole("img", { name: "Profile photo" })).toHaveAttribute("src", photo);
  });

  it.each(photoTemplateKeys)("%s leaves the photo out when Show photo is off", (key) => {
    renderPaper(layoutFor(key, { showPhoto: false }));
    expect(screen.queryByRole("img", { name: "Profile photo" })).not.toBeInTheDocument();
  });

  it.each(photoTemplateKeys)("%s still renders when the resume has no photo", (key) => {
    renderPaper(layoutFor(key), null);
    expect(screen.queryByRole("img", { name: "Profile photo" })).not.toBeInTheDocument();
    expect(screen.getByText("Daniel Okafor")).toBeInTheDocument();
  });

  it("templates without photo support ignore the photo", () => {
    for (const template of templateRegistry.filter((entry) => !entry.supportsPhoto)) {
      const { unmount } = renderPaper(layoutFor(template.key as TemplateKey));
      expect(screen.queryByRole("img", { name: "Profile photo" }), template.key).not.toBeInTheDocument();
      unmount();
    }
  });

  it("gallery thumbnails of sample resumes show a silhouette, never the user's photo", () => {
    // Thumbnails scale themselves with a ResizeObserver, which the simulated browser lacks.
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    render(<ResumePhotoProvider url={photo}><TemplateThumbnail content={content} layout={layoutFor("sidebar")} /></ResumePhotoProvider>);
    expect(screen.getByRole("img", { name: "Profile photo", hidden: true })).toHaveAttribute("src", PLACEHOLDER_PHOTO_URL);
  });

  it("the With photo filter lists only templates that show a photo", () => {
    const filtered = filterTemplates(galleryTemplates(), "photo");
    expect(filtered.length).toBeGreaterThan(0);
    expect(filtered.every((template) => template.supportsPhoto)).toBe(true);
    expect(filtered.map((template) => template.key)).toEqual(expect.arrayContaining(["sidebar", "bold_header"]));
  });
});
