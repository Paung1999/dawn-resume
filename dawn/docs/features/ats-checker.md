# dawn ATS Checker Feature Specification

Status: Draft

## Purpose

The ATS Checker evaluates an existing resume against a job description. It is an upload-and-analysis feature, not the resume creation editor.

## Primary flow

1. User chooses **ATS Checker**.
2. User uploads a PDF, DOCX, or TXT resume.
3. The API validates the file, stores the original securely, extracts text and basic structure, and creates an analysis-ready snapshot.
4. The web app displays the uploaded resume in a preview panel before analysis. The extracted text or parsing warnings must be visible when the source file cannot be rendered reliably.
5. User adds a job description by pasting text, uploading a text-readable file, or selecting an existing job description.
6. User starts the check.
7. The API runs deterministic ATS checks and the AI analysis asynchronously.
8. The report displays the score, evidence, findings, and recommendations.

## Resume upload requirements

- Accept PDF, DOCX, and TXT in the first release unless a confirmed product decision narrows this list.
- Validate MIME type, extension, file size, page count where applicable, and extractable text.
- Preserve the original file and never overwrite it with an AI-generated version.
- Show filename, file type, page count when available, extraction status, and parsing warnings.
- Let the user replace or remove an uploaded file before starting a check.
- Store extracted text and structured extraction separately from the source file.
- Never execute or trust content from an uploaded file as instructions.

## Preview requirements

- Show a faithful PDF preview when the uploaded file is a PDF.
- Show a page-like document preview or extracted-text preview for DOCX/TXT.
- Make it clear whether the user is viewing the original file or extracted text.
- Highlight missing text, unsupported layout, unreadable symbols, and likely parsing-order problems.
- The user must be able to continue to analysis only after the upload has reached a valid ready state.

## Analysis output

The report must include:

- Overall score from 0–100.
- Keyword alignment, skills/evidence, experience alignment, clarity/achievements, structure/readability, and job coverage sub-scores.
- Matched keywords with the resume evidence that matched them.
- Missing or weakly supported keywords, clearly distinguished from suggestions.
- Section detection results and missing/weak sections.
- Formatting and ATS-readability findings.
- Prioritized recommendations with severity, affected section, explanation, and suggested next action.
- A clear distinction between facts extracted from the resume and AI-generated advice.

The score must combine deterministic checks with AI-assisted extraction and recommendations. AI must not invent experience, education, skills, dates, employers, metrics, or achievements.

## States and failure handling

- `idle`: no resume selected.
- `uploading`: source file is being uploaded.
- `extracting`: text/structure extraction is running.
- `ready`: preview and extracted content are available.
- `queued`, `processing`, `completed`, `failed`, `cancelled`: analysis lifecycle.
- Allow retry for transient extraction/provider failures.
- Preserve a failed analysis record with a safe user-facing error and request ID.

## Suggested API capabilities

- `POST /v1/resumes/uploads` — upload or create an imported resume source.
- `GET /v1/resumes/:resumeId/preview` — obtain a protected preview/download URL or extracted preview data.
- `POST /v1/analyses` — start a check using an imported or structured resume snapshot and a job description.
- `GET /v1/analyses/:analysisId` — retrieve report and evidence.
- `POST /v1/analyses/:analysisId/retry` — retry an eligible failed analysis.
- `POST /v1/resumes/:resumeId/convert-to-builder` — explicit, reviewable conversion of extracted content into structured builder content.

## Acceptance criteria

- A user can upload a resume and see it before checking.
- A user cannot start a check while the upload or extraction is invalid.
- The analysis is tied to an immutable resume snapshot and job-description snapshot.
- A completed report shows both score and explainable findings.
- The original upload remains available after analysis.
- A user can explicitly convert parsed content into the Resume Builder without losing the original upload.
