import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { BuilderResumePaper } from "@/components/builder-resume-paper";
import { FONTS } from "@/lib/font-registry";
import { galleryTemplates, getTemplateDef, templateRegistry, type TemplateKey } from "@/lib/template-registry";
import { templateSamples } from "@/lib/template-samples";
import { DEFAULT_BUILDER_LAYOUT } from "@/lib/types";

/** The keys the API accepts, read from its registry so the two lists can't drift apart unnoticed. */
function apiTemplateKeys() {
  const source = readFileSync(path.resolve(process.cwd(), "../api/src/modules/resumeBuilder/template-registry.ts"), "utf8");
  const list = source.slice(source.indexOf("["), source.indexOf("] as const"));
  return [...list.matchAll(/"([a-z_]+)"/g)].map((match) => match[1]);
}

describe("template registry", () => {
  it("has exactly the template keys the API accepts", () => {
    expect(templateRegistry.map((template) => template.key).sort()).toEqual(apiTemplateKeys().sort());
  });

  it("offers the new templates in the gallery, with fonts that exist", () => {
    const keys = galleryTemplates().map((template) => template.key);
    expect(keys).toEqual(expect.arrayContaining(["portrait", "horizon", "studio", "clarity"]));
    for (const template of galleryTemplates()) {
      if (template.defaultFont) expect(FONTS.map((font) => font.key), template.key).toContain(template.defaultFont);
    }
  });

  it("keeps Executive as the first template, which new resumes start on", () => {
    expect(galleryTemplates()[0]?.key).toBe("executive");
  });

  it("flags two-column layouts for ATS review and single-column ones as ATS-safe", () => {
    for (const key of ["studio", "harbor"]) expect(getTemplateDef(key).atsSafe, key).toBe(false);
    for (const key of ["portrait", "horizon", "clarity", "scholar", "engineer", "spotlight", "marker", "broadsheet", "salon", "frame"]) expect(getTemplateDef(key).atsSafe, key).toBe(true);
  });

  it.each(galleryTemplates().map((template) => template.key as TemplateKey))("%s renders the heading and every section", (key) => {
    const content = templateSamples.finance;
    const { container, unmount } = render(createElement(BuilderResumePaper, { content, layout: { ...DEFAULT_BUILDER_LAYOUT, templateKey: key } }));

    expect(container.querySelector(`[data-template="${key}"]`)).not.toBeNull();
    expect(container.querySelector("#builder-preview-section-heading")).not.toBeNull();
    expect(screen.getByText("Daniel Okafor")).toBeInTheDocument();
    for (const section of ["summary", "experience", "education", "skills", "certifications", "languages"]) {
      expect(container.querySelector(`#builder-preview-section-${section}`), `${key} ${section}`).not.toBeNull();
    }
    // Every fact of the first job is on the page, whichever way the template arranges it.
    const job = content.experience[0]!;
    const paper = container.querySelector(".builder-paper")!.textContent!;
    for (const fact of [job.title, job.employer, job.location, job.startDate, job.bullets?.[0], content.education[0]!.institution, content.education[0]!.fieldOfStudy]) if (fact) expect(paper).toContain(fact);
    unmount();
  });
});
