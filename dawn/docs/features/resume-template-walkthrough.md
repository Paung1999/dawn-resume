# Resume template walkthrough

This guide describes how resume templates work in the current Builder and how to refine or add one without changing resume content.

## What a template is

Templates are coded React components, not AI-generated documents. A resume's layout stores a `templateKey`. The registry maps that key to a component plus default settings, and the component renders the user's content with their accent color, font, spacing, and page margins.

There is one renderer. The gallery thumbnails, the Builder preview, the Finish preview, and the exported PDF all render through `BuilderResumePaper`. The API makes PDFs by opening the web app's `/print/resume/:id` page in headless Chromium, so a change to a template shows up in the PDF without a second implementation.

## Current templates

The gallery shows twenty templates:

| Key | Name | Style | ATS-safe | Photo | Notes |
| --- | --- | --- | :---: | :---: | --- |
| `executive` | Executive | Classic | Yes | | Centered serif heading; default font EB Garamond |
| `sidebar` | Sidebar | Modern | No | Yes | Tinted side column for contact, skills, and languages; the photo replaces the initials circle; default font Lato |
| `timeline` | Timeline | Modern | Yes | | Career history along a timeline with dates in the margin; default font Source Sans 3 |
| `bold_header` | Bold Header | Modern | Yes | Yes | Color header band and skill tags; the photo sits in the band; default font Inter |
| `portrait` | Portrait | Modern | Yes | Yes | Round photo beside the name, contact icons, tinted section headings, skill tags; default font Open Sans |
| `horizon` | Horizon | Classic | Yes | Yes | Square photo at top right, double rule under the heading, larger title-case section headings; default font Lora |
| `studio` | Studio | Modern | No | Yes | Color column with photo, name, contact, skills, certifications, and languages in white; default font Work Sans |
| `clarity` | Clarity | Minimal | Yes | | Section names in a left gutter beside their entries, light name, quiet contact line; default font IBM Plex Sans |
| `spotlight` | Spotlight | Modern | Yes |  | Name and job titles in color, title and employer on one line, dates under them; default font Source Sans 3 |
| `harbor` | Harbor | Modern | No | Yes | Full-width header, then skills, languages, and certifications in a right-hand column; default font Lato |
| `scholar` | Scholar | Classic | Yes |  | Centered heading and section names, employer or school before the role; default font PT Serif |
| `engineer` | Engineer | Minimal | Yes |  | Dense two-line entries, with technologies beside a project's name; default font Source Serif 4 |
| `marker` | Marker | Modern | Yes |  | Section names as solid color labels; default font Work Sans |
| `broadsheet` | Broadsheet | Classic | Yes |  | Oversized serif name, heavy rules, larger summary; default font Source Serif 4 |
| `salon` | Salon | Minimal | Yes | Yes | Centered photo above a widely spaced name; default font Lato |
| `frame` | Frame | Classic | Yes | Yes | Contact details in labelled columns, square photo; default font Arimo |
| `classic` | Classic | Classic | Yes | | Traditional single column |
| `ledger_finance` | Ledger | Classic | Yes | | Small-caps headings and inline skill groups |
| `modern_left_date` | Modern | Modern | Yes | | Dates in a left gutter |
| `compact_onepage` | Compact | Minimal | Yes | | Tighter spacing to fit more on one page |

Nine older templates are retired (`hidden`): `modern`, `editorial`, `minimal`, `signal`, `atelier`, `ledger`, `split` (Artistic), `bloom`, and `timeless`. Resumes that already use one still render and export, and the gallery still shows it to those users, marked as retired.

## How a selection travels through the app

1. New resumes start at `/app/resumes/new` (`web/src/pages/resume-builder-start.tsx`). The user picks a template and accent color, and the resume is created with that template, color, and the template's `defaultFont`.
2. Later, **Change** beside the template on the Finish step (`web/src/components/builder-template-dialog.tsx`) opens the same gallery. The import review page uses it too. All of them share `web/src/components/template-gallery.tsx` for thumbnails and filters.
3. Selecting a card saves its key as `layout.templateKey`. Content is not touched.
4. `web/src/components/builder-resume-paper.tsx` looks the key up with `getTemplateDef()` and renders the template's `Component`. An unknown key falls back to Classic.
5. The API checks the key against `api/src/modules/resumeBuilder/template-registry.ts` through the layout schema in `api/src/modules/resumeBuilder/schema.ts`.
6. PDF export (`api/src/modules/resumeBuilder/pdf.ts`) opens `/print/resume/:id` (`web/src/pages/resume-print.tsx`), which renders the same `BuilderResumePaper`.

## Files and responsibilities

| File | Responsibility |
| --- | --- |
| `web/src/lib/template-registry.ts` | Template keys, names, categories, ATS flag, descriptions, default fonts, thumbnail samples, `hidden`, defaults, and components |
| `web/src/components/resume-templates.tsx` | The designed template components, their `*_DEFAULTS`, and `createLegacyTemplate` for the older switch-based designs |
| `web/src/components/resume-templates-more.tsx` | Spotlight, Harbor, Scholar, Engineer, Marker, Broadsheet, Salon, and Frame |
| `web/src/components/resume-primitives.tsx` | Shared pieces templates are built from |
| `web/src/components/builder-resume-paper.tsx` | Picks the template component for a layout |
| `web/src/components/paper-preview.tsx` | Page sizing and the **Show page breaks** guide |
| `web/src/components/template-gallery.tsx` | Gallery cards, filters, and thumbnails |
| `web/src/lib/template-samples.ts` | Fictional sample resumes for thumbnails |
| `api/src/modules/resumeBuilder/template-registry.ts` | The list of accepted template keys |
| `api/src/modules/resumeBuilder/font-registry.ts` and `web/src/lib/font-registry.ts` | The 15 fonts; keys must match |
| `api/playwright/resume-pdf.spec.ts` | PDF visual regression snapshots |

The web registry holds everything about a template. The API keeps only the list of keys, so it can reject unknown values. Keep the two key lists in sync, and treat keys as permanent: they are saved in users' layouts.

## Registry fields

Each entry in `web/src/lib/template-registry.ts` has:

- `key`, `name`, and `category` (`classic`, `modern`, or `minimal`, used by the gallery filters).
- `atsSafe`: whether the layout keeps a reliable reading order. The gallery's **ATS-safe** filter and badge use this flag.
- `defaults`: `headerStyle`, `headingStyle`, `columns`, and optional `fontScale`, `sectionGapScale`, `paragraphGapScale`, and `lineHeightScale`.
- `Component`: the React component that renders the resume.
- Optional `description` (the gallery card's one-line summary), `defaultFont` (applied when the template is picked; the user can change it), `sample` (which sample resume the thumbnail shows while the user's resume is mostly empty), `hidden` (retired from the gallery), and `supportsPhoto` (the template shows the profile photo; the gallery adds a **Photo** badge and lists it under **With photo**).

The Sidebar, Studio, and Harbor templates mark their columns with `data-flow-main` and `data-flow-aside`, so the page-break guide in `paper-preview.tsx` follows the main column and still counts a long side column.

The registry order is the gallery order, and the first template is the one new resumes start on. Keep Executive first.

## Profile photos

A photo belongs to the resume, not to its content. It is stored as a file with a `ResumePhoto` row, so it never reaches the AI, the plain-text export, or saved versions, and changing it doesn't touch `Resume.updatedAt`.

- Templates get the photo from `ResumePhotoProvider` (in `resume-primitives.tsx`). Call `useResumePhoto(layout)`, which returns nothing when the resume has no photo or the user turned off **Show photo** (`layout.showPhoto`). Draw it with `<ResumePhoto>`, sized in `em` so it scales with the font size.
- The Builder page provides the photo once for every preview on the page. The print page gets it as a data URL in `print-data`, because headless Chromium has no user session.
- Gallery thumbnails of sample resumes show a neutral silhouette (`PLACEHOLDER_PHOTO_URL`), never a person.
- A template must still look finished without a photo. Sidebar and Studio fall back to an initials circle; the others close up the space.

To give a template a photo, use `useResumePhoto` in its header, set `supportsPhoto: true` in the registry, and check it with and without a photo.

## Refining a template

1. Decide the template's purpose and audience first, for example conservative finance, modern product, or academic. Define its type scale, spacing, alignment, and accent use before editing.
2. Change its component in `resume-templates.tsx`, or its `defaults` in the registry.
3. Compare the gallery thumbnail, the full preview, and an exported PDF. Check a mostly empty resume, a dense resume, and one long enough to span several pages.
4. Run `npm run test:pdf` in `api` if the template has PDF snapshots (Classic, Compact, Ledger, and Modern do, and Sidebar, Bold Header, Portrait, Horizon, Studio, Clarity, and the eight in `resume-templates-more.tsx` have one with a photo uploaded). Update the reference images only when the change is intended.

## Adding a template

1. Pick a permanent, lowercase key that isn't in use. Never reuse or rename a key that may already be saved.
2. Build the component in `resume-templates.tsx` from the shared primitives, with its `*_DEFAULTS`.
3. Add the registry entry in `web/src/lib/template-registry.ts` with a description, sample, and, if it needs one, a default font.
4. Add the key to `builtInTemplateKeys` in `api/src/modules/resumeBuilder/template-registry.ts`. `web/src/lib/template-registry.test.ts` fails if the two lists differ.
5. Check the gallery card, ATS badge, preview, page breaks, and PDF. Mark a layout ATS-safe only when its reading order supports it; two-column layouts are usually not.

To retire a template, set `hidden: true` instead of deleting it.

## Make templates feel designed, not generated

- Give each template a clear visual idea instead of changing only its name or accent.
- Use a deliberate type hierarchy and consistent spacing. Use bars, bands, and uppercase only when they serve the template's purpose.
- Keep the content order and wording user-owned. A template controls presentation, not resume content.
- Prefer one-column layouts for the clearest reading order and ATS compatibility.
- Use realistic sample content for thumbnails, but never save sample content into a real resume.
