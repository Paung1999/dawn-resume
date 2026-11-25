# Resume template walkthrough

This guide describes how resume templates work in the current builder and how to add or refine one without changing resume content.

## What a template is today

Templates are **coded presets**, not AI-generated documents. The builder stores a `templateKey` in the resume layout. The selected preset controls a small set of visual switches: header treatment, section-heading treatment, and one or two columns. The paper renderer combines those switches with the user-selected accent color, font, spacing, and page margins.

The gallery can look more AI-generated than intended because several choices are combinations of the same small set of visual switches. When a resume is mostly empty, every thumbnail also uses the same fixed sample resume. The sample content is only for preview; it is not inserted into the user's resume.

## How a selection travels through the app

1. The Layout workspace opens the template gallery in `web/src/pages/resume-builder.tsx`.
2. The gallery reads names, tags, and preview settings from `web/src/lib/template-registry.ts`.
3. Selecting a card saves its stable `key` as `layout.templateKey`.
4. The browser preview renders the resume through `web/src/components/builder-resume-paper.tsx`.
5. The API validates the key using `api/src/modules/resumeBuilder/template-registry.ts` and `api/src/modules/resumeBuilder/schema.ts`.
6. PDF export uses the server renderer in `api/src/modules/resumeBuilder/pdf.ts`.

The browser and API registries are currently duplicated. Keep their keys and visual definitions in sync. The template key is part of saved layout data, so treat existing keys as stable identifiers.

## Files and responsibilities

| File | Responsibility |
| --- | --- |
| `web/src/lib/template-registry.ts` | Frontend template keys, display names, gallery tags, ATS badge, and visual preset properties. |
| `api/src/modules/resumeBuilder/template-registry.ts` | Backend copy of template keys and properties; supplies the accepted key list to the layout schema. |
| `web/src/components/builder-resume-paper.tsx` | Browser preview renderer. Maps preset properties to layout and markup. |
| `api/src/modules/resumeBuilder/pdf.ts` | PDF HTML renderer. Its CSS must produce the same document design as the browser renderer. |
| `web/src/pages/resume-builder.tsx` | Template gallery, filters, thumbnails, and fixed preview sample content. |
| `api/src/modules/resumeBuilder/schema.ts` | Validates persisted layout, including `templateKey`. It imports the backend registry keys. |

## Refining an existing preset

1. Choose the template's purpose and audience first: for example, conservative finance, modern product, or academic. Keep the design restrained and define its type scale, spacing, alignment, and accent use before editing CSS.
2. Update the relevant preset properties in **both** registries. The current properties are `header`, `headingStyle`, `columns`, `atsSafe`, and gallery `tags`.
3. Update the browser renderer in `builder-resume-paper.tsx` for the preview appearance.
4. Update the matching rules in `pdf.ts`. Browser-only changes will not carry over to downloaded PDFs.
5. Compare the gallery thumbnail, full preview, and exported PDF. Check a mostly empty resume, a dense resume, and a resume long enough to span multiple pages.

If the design needs a new kind of visual treatment, add an explicit preset property and implement that property in both renderers. Avoid stacking more name-only variants on the same few style combinations; that makes the gallery larger without making the designs meaningfully different.

## Adding a new template

1. Pick a permanent, lowercase key that is not already in use. Do not reuse or rename a key that may already be saved in a user's layout.
2. Add the same entry to `web/src/lib/template-registry.ts` and `api/src/modules/resumeBuilder/template-registry.ts`. Keep `key`, `name`, `atsSafe`, `header`, `headingStyle`, and `columns` aligned. Add gallery tags for the filters where the card should appear.
3. If the template needs a visual treatment that does not exist, extend the shared definition shape in both registries and implement it in both renderers. The API's Zod schema obtains valid keys from its registry, so no separate key list should be hard-coded.
4. Confirm the gallery displays the name, ATS badge, and preview as intended. Two-column templates currently receive an ATS warning in the gallery; preserve that warning for layouts where reading order may be less reliable.
5. Review the rendered PDF for font, margin, columns, page breaks, and section-heading consistency. Keep page-break behavior in the renderers; a template should not keep an entire section together when it spans pages.

## Designed templates and the gallery

Executive, Sidebar, Timeline and Bold Header are hand-built components in `web/src/components/resume-templates.tsx` rather than combinations of the legacy switches. Registry entries can also set:

- `description`: the one-line summary shown on the gallery card.
- `defaultFont`: the font applied when a user picks the template. They can still change it afterwards.
- `sample`: which fictional resume from `web/src/lib/template-samples.ts` the thumbnail shows while the user's own resume is mostly empty.
- `hidden`: retires a template from the gallery. Resumes that already use it keep rendering and exporting, and the gallery still shows it to those users, marked as retired.

New resumes start at `/app/resumes/new` (`web/src/pages/resume-builder-start.tsx`), where the user picks a template and accent color before the guided stages. The resume is created with that template, color and the template's `defaultFont`. The start page and the builder's gallery share their thumbnail and filter code in `web/src/components/template-gallery.tsx`.

The Sidebar template marks its columns with `data-flow-main` and `data-flow-aside` so the preview's page-break guide in `paper-preview.tsx` follows the main column and still counts a long side column.

## Make templates feel designed, not generated

- Give each template a clear visual idea instead of changing only its name or accent.
- Use a deliberate type hierarchy and consistent spacing. Avoid decorative bars, banners, and uppercase treatment unless they serve the template's purpose.
- Keep the content order and wording user-owned. A template controls presentation, not resume content.
- Prefer one-column layouts for the clearest reading order and ATS compatibility. Mark a layout ATS-safe only when its structure supports that claim.
- Use realistic sample content for thumbnail evaluation, but do not save or copy sample content into a real resume.
- Compare the screen preview and PDF side by side. The browser and PDF renderers are separate implementations and can drift.

## Current limitations to address in a larger template redesign

- The two registries duplicate the same list, so parity depends on updating both.
- Presets have only a few visual switches; the gallery currently has many names relative to the number of distinct layout systems.
- The browser and PDF renderers duplicate document markup and styling rather than sharing one renderer.
- The empty-resume gallery uses one generic sample resume for every template.

A more scalable redesign would define a richer design system for each template and reduce duplication between the browser and PDF output. That is a renderer and template architecture change; changing registry labels alone will not make the templates more professional.
