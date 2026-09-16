# dawn Resume Builder Feature Specification

Status: Draft

## Purpose

The Resume Builder lets a user create a resume from structured content, select a modern design, preview it, and download the finished document. It is separate from the ATS Checker upload flow.

This document covers data, export, and UI. Bugs in §7 and the visual hierarchy pass in §8 change presentation and preview/export *rendering of content*. They must not change ATS-safe mode flags, version snapshots, or async export job lifecycle.

## Primary flow

1. User chooses **Resume Builder**.
2. User starts with a blank resume, an ATS-safe template, or content explicitly converted from an imported resume.
3. User completes and edits sections one at a time.
4. The app autosaves structured content and shows save status.
5. User may change the design/template and visual options (secondary to the initial choice at create time).
6. User previews the complete resume in a print/page view that reads as a document, not as app chrome.
7. User creates a named version and downloads one or more supported formats.
8. User may send the structured version to the ATS Checker for job-specific scoring.

## Resume Library and uploaded source handoff

Resume Library entries are intentionally different by source:

- `BUILDER` resumes show a `DAWN BUILDER` badge and open in the existing section-by-section Resume Builder.
- `IMPORTED` resumes show an `UPLOADED` badge and open in an Uploaded Resume Viewer/Details page. They must not render the Builder's structured preview.
- The Uploaded Resume Viewer shows the preserved original PDF, DOCX, or TXT document whenever technically possible, along with the uploaded date, file type, Download, ATS Check, Resume Check, and Import to Builder actions.
- Importing creates a separate `BUILDER` resume populated from available extracted contact, summary, experience, education, skills, and other supported fields. The original uploaded file remains the source document and is never replaced.

The existing `Resume.sourceType` naming is sufficient for this behavior: `IMPORTED` is the saved uploaded-original state, while a successfully converted editable copy behaves as a `BUILDER` resume.

## Structured sections

MVP sections:

- Contact information
- Professional summary
- Work experience with role, employer, location, dates, and bullet achievements
- Education
- Skills grouped by category
- Projects
- Certifications
- Awards
- Languages
- Custom sections

Each section must have a stable schema and ordering. The rendered document must be derived from structured data, not stored as the only source of truth.

### Identity fields (must stay distinct)

| Field | Stored on | Audience | Used in document header? |
|---|---|---|---|
| Resume library name (`Resume.name`) | Resume record | Owner only (library, editor chrome, versions) | **Never** |
| Contact full name | `contentJson.contact.name` | Employers | Yes, when non-empty |
| Contact headline | `contentJson.contact.headline` | Employers | Yes, when non-empty |

The library name is an internal label (for example “Junior Software Developer”). It must never be used as a fallback for the preview headline, contact name, PDF/DOCX title, or plain-text header.

### Skills schema

Skills are stored as labeled groups, not a single flat string:

```ts
type SkillGroup = {
  category: string; // e.g. "Languages", "Frontend"
  items: string[];  // e.g. ["JavaScript", "TypeScript"]
};
```

`contentJson.skills` is `SkillGroup[]`. A group with no items is omitted from render. A group with an empty category still renders its items as an unlabeled list. Legacy `string[]` payloads, if still present, must be normalized to a single uncategorized group before render so old drafts do not crash.

## Design and template requirements

- Include at least two modern designs in the first release.
- Every design must have a predictable reading order, selectable text, standard headings, and an ATS-safe mode.
- Let the user change typography, accent color, spacing, and template without changing resume facts.
- Avoid placing important content only in tables, text boxes, icons, images, headers, or footers.
- Show warnings when a visual choice can reduce ATS readability.
- Keep templates behind a renderer interface so new designs do not require changing resume data models.

ATS-safe mode, template keys, and layout metadata remain separate from `contentJson`. The visual hierarchy pass in §8 restyles chrome and the document surface; it does not alter those data boundaries.

## Preview and export

- Provide a live preview while editing.
- Show page breaks and overflow before export.
- Support PDF and DOCX downloads for the first release, with plain-text export as an ATS fallback.
- Exports must use the selected template and the exact saved version.
- Export jobs must be asynchronous when rendering is expensive and must expose `queued`, `processing`, `completed`, and `failed` states.
- Generated files must not contain hidden text, fabricated content, or provider metadata.
- Live preview, PDF, DOCX, and TXT must share the same **content rendering rules** in §7 (grouped skills, omit empty fields, never leak library name or form placeholders). Job status, polling, and version pinning stay as specified above.

## AI assistance boundaries

AI assistance is optional inside the builder and must be clearly separated from normal editing. If enabled, it may:

- Improve clarity or grammar of user-provided content.
- Suggest stronger action verbs.
- Suggest where a measurable outcome may be missing.
- Tailor a user-approved bullet to a job description without adding unsupported facts.

AI must never silently create employment history, education, skills, metrics, employers, or certifications. All generated text requires user review before it becomes part of a saved version.

The sparkle / AI glyph is reserved for these genuine AI-assisted actions (and “Check ATS”). See §8.5.

## Suggested API capabilities

- `POST /v1/resumes` — create a blank or template-based structured resume.
- `PATCH /v1/resumes/:resumeId` — autosave structured sections and layout settings.
- `POST /v1/resumes/:resumeId/versions` — create an immutable named version.
- `GET /v1/resumes/:resumeId/preview` — render preview data or a protected preview asset.
- `GET /v1/resumes/:resumeId/source-file` — download the protected original uploaded file.
- `GET /v1/resumes/:resumeId/source-preview` — render a protected DOCX preview where supported.
- `POST /v1/exports` — create a PDF, DOCX, or TXT export job.
- `GET /v1/exports/:exportId` — retrieve export status and download information.

## 7. Preview renderer bugs

Treat the following as defects with automated tests. They apply to the live builder preview and to PDF/DOCX/TXT renderers that emit the same structured content. They do not change export job states or versioning.

### 7.1 Skills: one labeled row per category

**Problem:** Categories render as one run-on line, for example `Languages: JavaScript · TypeScript Frontend: React...`.

**Required behavior:** Each skill group is its own row/block: category label, then that group’s items. Items within a group may use middots or commas. Groups must not concatenate on a single line. Order follows `contentJson.skills`.

**Tests:**

| Case | Input | Expected |
|---|---|---|
| Multiple categories | `[{ category: "Languages", items: ["JavaScript", "TypeScript"] }, { category: "Frontend", items: ["React"] }]` | Two groups. “Languages” and “Frontend” are not adjacent on one line. “TypeScript” is not immediately followed by “Frontend”. |
| Single category | One group with several items | One labeled row; items separated within the row. |
| Empty group omitted | Group with `items: []` plus a populated group | Empty group absent; populated group still renders. |
| Uncategorized | `{ category: "", items: ["Excel"] }` | Items render without a fake category heading. |
| Legacy flat list | `skills: ["React", "Node"]` | Normalizes to one group; no crash; items visible. |

### 7.2 Empty experience: never show form placeholders as content

**Problem:** Empty Job title, Company, and similar fields show editor placeholder copy (or hardcoded stand-ins such as “Role title” / “Company”) inside the live document.

**Required behavior:**

- The document preview renders **saved data only**.
- Blank strings, whitespace-only strings, and unused optional fields are omitted, not replaced with placeholder text.
- An experience **entry** with no saved title, company, location, dates, or bullets does not emit fake labels. If the whole Experience section has no populated entries, omit the section from the document.
- Optional chrome (outside the paper, or a muted prompt that cannot be mistaken for resume body type): “Add your first role”. That prompt uses app empty-state styling (smaller, muted, not document heading type) and is not included in PDF/DOCX/TXT.

The same omit-empty rule applies to education, projects, and other optional lines (no “Degree”, “School”, or “Project name” stand-ins).

**Tests:**

| Case | Input | Expected |
|---|---|---|
| Empty experience list | `experience: []` | No Experience heading in the document. No “Job title”, “Company”, “Role title”, or field placeholders. Optional muted “Add your first role” may appear **outside** document content. |
| Blank new role | One entry with all empty strings | Entry contributes no placeholder text. Section omitted or shows only the chrome empty prompt. |
| Partial role | `title: "Engineer"`, empty company | Document shows “Engineer”. Does not show “Company” or the input placeholder. |
| Populated role | Title, company, dates, bullets filled | All saved fields render; no placeholder strings. |
| Education/projects empty | Empty arrays | No fake “Degree” / “Project name” in the document. |

### 7.3 Library name must not leak into the document header

**Problem:** The internal library name (for example “Junior Software Developer”) appears as the live preview headline instead of contact name / headline.

**Required behavior:**

- Document title line = `contact.name` when non-empty; otherwise omit the title line (do not substitute `Resume.name` or “Your name” as if it were the candidate).
- Document subtitle = `contact.headline` when non-empty; otherwise omit.
- Library name remains in editor chrome (“Resume name” field, library cards, version labels) only.

**Tests:**

| Case | Library name | `contact.name` | `contact.headline` | Document header |
|---|---|---|---|---|
| Leak regression | `"Junior Software Developer"` | `""` | `""` | Must **not** contain “Junior Software Developer”. |
| Real name | `"Junior Software Developer"` | `"Ada Lovelace"` | `"Software engineer"` | Title Ada Lovelace; subtitle Software engineer; library name absent from the paper. |
| Name only | `"Target: PM intern"` | `"Ada Lovelace"` | `""` | Title Ada Lovelace; no library name; no empty headline placeholder. |
| Export parity | Same as leak regression | `""` | `""` | PDF/DOCX/TXT header/title must not use library name as the candidate name. |

### 7.4 Unanchored overlay on “Resume name”

**Problem:** A floating tooltip or autocomplete box overlaps the “Resume name” input with no visible anchor or arrow.

**Required behavior:** No orphan overlay on that field. Either:

- Remove it if it is not an intentional product control (including disabling browser autofill on the library-name input when that is the source), or
- If a helper is required, attach it to the field (arrow or caret, correct `z-index`, does not cover the label or the value).

**Tests:**

| Case | Expected |
|---|---|
| Focus Resume name | No floating panel that is not tied to the input (no disconnected tooltip, no overlapping suggestion box without an origin). |
| Type a library name | Helper copy, if any, sits below the field as body text or a properly anchored popover. |
| Accessibility | If a popover remains, it is labelled, dismissible, and does not obscure the input’s accessible name. |

## 8. Visual hierarchy pass (one cohesive redesign)

Items 8.1–8.5 are a **single design pass**, not per-component tweaks. The goal is a clear importance ladder across the builder and library: what is navigation, what is the user’s document, and what is AI. Do not restyle one card type in isolation and leave the others matching it.

**Out of scope for this pass:** ATS-safe reading order and content constraints, version create/list APIs, export job states, scoring, and structured `contentJson` facts (except renderer rules in §7).

### Hierarchy

| Importance | Surfaces | Treatment |
|---|---|---|
| Highest (the artifact) | Live resume preview / print page | Paper document: page shadow, margins, document typography independent of app UI. Not a shadcn card clone. |
| High (where I am) | Active section in the builder | Compact stepper or tabs; selected item is louder (weight, contrast, indicator). |
| Medium (library objects) | Resume list cards | Title + meta; icon optional; **not** the same layout as section navigation. |
| Secondary (change design) | In-builder template control | Reads as “Change template”, not a first-run chooser. |
| Utility | Buttons, save status, export | App chrome (shadcn, product teal). |

### 8.1 Differentiated navigation

Do not use the same icon-circle + title + subtitle card for templates, sections, and library items.

- **Section list (Contact, Summary, Experience, …):** compact tabs or a stepper. One active item at a time; inactive items quieter (no large identical cards). Sequential editing remains the primary flow.
- **Resume library cards:** keep object-list treatment (name, updated date, actions). Do not reuse the section-stepper pattern.
- **Templates:** thumbnail or compact selectable tiles, visually distinct from section tabs.

The active section must be obvious at a glance (indicator, type weight, or contrast)—not a slight border tweak on an otherwise identical card.

### 8.2 Library status badges

Do not show an “active” (or equivalent) badge on every card. A badge that never changes conveys no information.

Show a badge only when status **varies and matters**, for example archived vs current, or imported vs builder, and only on cards in that state. If every visible resume shares the default draft/active state, show **no** status badge.

### 8.3 One primary template selection

Template is chosen **once as the primary act** when creating a resume (new-resume flow).

The in-builder control stays so users can switch designs later, but it must read as **Change template**: smaller, secondary, labeled as a change, not a second “pick your starting layout” gallery that duplicates the create modal.

Create-flow copy should not imply the builder will ask the same first-run question again. ATS-safe warnings when a visual choice hurts parseability stay on the change-template control.

### 8.4 Chrome vs document

Builder chrome (sidebar, cards, buttons, save badge) and the resume preview currently share font and teal accent, so the paper does not look like what an employer sees.

Deliberately split them:

- **App chrome:** product sans, product teal, shadcn components, compact controls.
- **Document:** page-like surface (white/off-white sheet on a contrasting desk background), document typefaces per template, heading styles that belong to the template—not to the app. Product teal on the paper only if that template’s accent is teal.

A viewer should not confuse section tabs with resume headings.

### 8.5 Sparkle / AI icon reserved for AI

Use the sparkle (or equivalent AI) icon **only** for genuine AI-assisted actions, for example Check ATS, rewrite suggestions, or other in-builder AI.

Do **not** use it on plain navigation such as “Open editor and tailor it” on library cards. That control should use a non-AI affordance (open/edit icon and plain language).

Product logo/mark in the app shell may remain a brand exception; action-level UI must not.

## Acceptance criteria

- A user can build a resume section by section without uploading a file first.
- A user can choose at least two designs and preview the result before downloading.
- A saved version can be exported as PDF and DOCX, with plain text available as fallback.
- Refreshing the page does not lose saved section data.
- A user can duplicate a version before tailoring it to another role.
- The same structured resume can be submitted to the ATS Checker without re-entering its content.
- Skills preview and exports show each category as its own labeled group (§7.1).
- Empty experience (and other empty fields) never appear as placeholder copy in the document; empty vs populated states are covered by tests (§7.2).
- Document header uses contact name/headline only; library name never appears on the paper or in export titles as the candidate name (§7.3).
- Resume name has no unanchored overlapping tooltip/autocomplete (§7.4).
- Section navigation, library cards, and template picking are visually distinct; the active section is the loudest nav item (§8.1).
- Library cards do not show a uniform status badge (§8.2).
- Template is chosen primarily at create time; the builder control is a change-template action (§8.3).
- Preview reads as a document; chrome reads as the app (§8.4).
- Sparkle icon is not used for non-AI navigation (§8.5).
- ATS-safe mode, named versions, and async export job states behave as before this UI pass.
