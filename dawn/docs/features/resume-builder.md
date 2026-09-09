# dawn Resume Builder Feature Specification

Status: Draft

## Purpose

The Resume Builder lets a user create a resume from structured content, select a modern design, preview it, and download the finished document. It is separate from the ATS Checker upload flow.

## Primary flow

1. User chooses **Resume Builder**.
2. User starts with a blank resume, an ATS-safe template, or content explicitly converted from an imported resume.
3. User completes and edits sections one at a time.
4. The app autosaves structured content and shows save status.
5. User chooses a design/template and visual options.
6. User previews the complete resume in a print/page view.
7. User creates a named version and downloads one or more supported formats.
8. User may send the structured version to the ATS Checker for job-specific scoring.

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

## Design and template requirements

- Include at least two modern designs in the first release.
- Every design must have a predictable reading order, selectable text, standard headings, and an ATS-safe mode.
- Let the user change typography, accent color, spacing, and template without changing resume facts.
- Avoid placing important content only in tables, text boxes, icons, images, headers, or footers.
- Show warnings when a visual choice can reduce ATS readability.
- Keep templates behind a renderer interface so new designs do not require changing resume data models.

## Preview and export

- Provide a live preview while editing.
- Show page breaks and overflow before export.
- Support PDF and DOCX downloads for the first release, with plain-text export as an ATS fallback.
- Exports must use the selected template and the exact saved version.
- Export jobs must be asynchronous when rendering is expensive and must expose `queued`, `processing`, `completed`, and `failed` states.
- Generated files must not contain hidden text, fabricated content, or provider metadata.

## AI assistance boundaries

AI assistance is optional inside the builder and must be clearly separated from normal editing. If enabled, it may:

- Improve clarity or grammar of user-provided content.
- Suggest stronger action verbs.
- Suggest where a measurable outcome may be missing.
- Tailor a user-approved bullet to a job description without adding unsupported facts.

AI must never silently create employment history, education, skills, metrics, employers, or certifications. All generated text requires user review before it becomes part of a saved version.

## Suggested API capabilities

- `POST /v1/resumes` — create a blank or template-based structured resume.
- `PATCH /v1/resumes/:resumeId` — autosave structured sections and layout settings.
- `POST /v1/resumes/:resumeId/versions` — create an immutable named version.
- `GET /v1/resumes/:resumeId/preview` — render preview data or a protected preview asset.
- `POST /v1/exports` — create a PDF, DOCX, or TXT export job.
- `GET /v1/exports/:exportId` — retrieve export status and download information.

## Acceptance criteria

- A user can build a resume section by section without uploading a file first.
- A user can choose at least two designs and preview the result before downloading.
- A saved version can be exported as PDF and DOCX, with plain text available as fallback.
- Refreshing the page does not lose saved section data.
- A user can duplicate a version before tailoring it to another role.
- The same structured resume can be submitted to the ATS Checker without re-entering its content.
