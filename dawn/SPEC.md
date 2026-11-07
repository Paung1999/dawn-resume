# dawn — Product & Engineering Specification

Status: Draft  
Product: AI-powered resume ATS checker and resume builder  
Platforms: Web, API, Mobile  
Repository model: Three independent repositories

## 1. Product overview

**dawn** helps a job seeker create a strong, readable resume and evaluate it against a job description before applying. The product should explain *why* a resume may be rejected by an Applicant Tracking System (ATS), recommend concrete improvements, and let the user export a polished resume.

The product consists of:

1. **Web app** — primary resume editing, analysis, preview, and export experience.
2. **API** — authentication, persistence, resume and job-description data, scoring, AI orchestration, and export jobs.
3. **Mobile app** — account access, resume library, quick scans, score history, and lightweight editing.

Each part is independently deployable and lives in its own repository. The API is the shared backend for both clients.

### Feature boundary: ATS Checker, Resume Checker, and Resume Builder

These are three separate product features that share accounts, storage where needed, and AI infrastructure. They must not be presented as one workflow:

1. **ATS Checker** — the user uploads an existing resume file, sees the uploaded resume, supplies a job description, and runs an AI-powered ATS analysis. The original file and extracted content are preserved so the user can review exactly what was analyzed.
2. **Resume Builder** — the user creates a resume through a guided Heading, Education, Experience, Skills, Summary, and Finalize flow. The user edits structured facts, receives optional grounded assistance, chooses a design, previews the result, and downloads a generated resume file in supported formats. The builder is not dependent on importing a file first.
3. **Resume Checker** — the user uploads or selects a resume and receives a standalone resume-health audit covering document synopsis, data identification, lexical analysis, and semantic analysis. It does not require a job description and must not be presented as a job-match score.

An imported ATS resume may optionally be converted into an editable builder resume after parsing, but this is an explicit action with a review step. The original upload remains unchanged. The existing three-repository architecture remains appropriate: the web app owns the experiences, the API owns parsing/analysis/export business logic, and mobile consumes the same capabilities in a narrower form.

Detailed feature requirements live in:

- docs/features/resume-checker.md
- `docs/features/ats-checker.md`
- `docs/features/resume-builder.md`
- `docs/OPEN-QUESTIONS.md`

## 2. Goals and non-goals

### Goals

- Let a user run a standalone, explainable resume-health check without a job description.

- Let a user upload an existing resume and inspect it before running an ATS check.
- Let a user create a separate resume from structured sections in the resume builder.
- Let a user paste or upload a job description and run an AI-powered ATS-oriented analysis.
- Provide an overall score with explainable sub-scores and prioritized recommendations.
- Provide modern selectable resume designs and downloadable exports in multiple formats.
- Support multiple resume versions tailored to different roles.
- Provide secure authentication and isolated user data.
- Provide a responsive web experience and a useful mobile companion.
- Provide realistic sample data for development and demos.

### Non-goals for MVP

- Direct job-board application submission.
- Guaranteed prediction of any employer's private ATS behavior.
- Human career coaching or recruiter review.
- Multi-user/team workspaces.
- Billing, subscriptions, or paid AI usage controls.
- Full visual parity between web and mobile editors.

## 3. MVP user journeys

### 3.1 Onboarding

1. User registers with name, email, and password or signs in.
2. User optionally selects target role, experience level, and preferred industry.
3. User lands on a dashboard with an empty state or seeded/demo resume.

### 3.2 Resume Checker: standalone resume-health audit

1. User opens Resume Checker.
2. User uploads a PDF, DOCX, or TXT resume, or selects a previously uploaded resume.
3. dawn validates the source, extracts text, preserves the original, and shows a preview.
4. User starts the check without entering a job description.
5. The API runs deterministic document, data, lexical, and structure checks, then uses the AI provider for schema-validated semantic analysis.
6. dawn returns an overall grade and score plus Document Synopsis, Data Identification, Lexical Analysis, and Semantic Analysis sections.
7. User reviews evidence and prioritized recommendations, then may open Builder or run the separate job-specific ATS Checker.

### 3.3 ATS Checker: upload, preview, and analyze an existing resume

1. User opens the ATS Checker feature.
2. User uploads a resume file (PDF, DOCX, or TXT within configured size/page limits).
3. dawn validates the file and extracts text and basic structure.
4. User sees a preview of the uploaded resume and can confirm that the content was read correctly.
5. User pastes or uploads a job description, or chooses one saved in the job library.
6. User starts the check and sees progress while deterministic checks and AI analysis run.
7. dawn returns the score, evidence, matched/missing keywords, formatting findings, and prioritized recommendations.
8. User can save the uploaded resume, download the report, or explicitly convert the parsed content into the Resume Builder for editing.

The uploaded file is an input to the checker; it is not silently rewritten or replaced.

### 3.4 Resume Builder: guided build, design, preview, and export

1. User opens Resume Builder and starts from a blank resume, a curated design, or an imported resume they explicitly chose to convert.
2. User completes a six-stage flow: Heading, Education, Experience, Skills, Summary, and Finalize. The stepper shows active, completed, and attention-needed states.
3. Each stage uses focused forms and repeatable-entry summaries. Education and Experience entries support add, edit, delete, and accessible reorder actions.
4. User may request grounded skill suggestions or up to three AI summary drafts. Suggestions are labelled and require explicit acceptance; they never silently create resume facts.
5. User reviews a paper-like preview while editing, then uses Finalize to change template, accent, typography, density, spacing, and section order without changing content.
6. User saves an immutable version and downloads the supported PDF/DOCX export, with plain-text ATS fallback where supported.

The detailed interaction, content, accessibility, AI, renderer, and export requirements
are defined in `docs/features/resume-builder.md`. Reference screenshots are treated as
design inspiration only; dawn must not copy third-party branding or unverified claims.

### 3.4.1 Resume Library source routing

The Resume Library must distinguish the original uploaded document from structured Builder resumes:

1. A `BUILDER` resume opens in the guided Resume Builder.
2. An `IMPORTED` resume represents the preserved original upload and opens in an Uploaded Resume Viewer/Details page.
3. Importing an uploaded resume creates a separate `BUILDER` resume populated with extracted structured fields; the original `IMPORTED` record and file remain unchanged.
4. The Uploaded Resume Viewer exposes the original document preview, download, ATS Checker, Resume Checker, and Import to Builder actions.

### 3.5 Check a resume against a job

1. User selects the uploaded resume from the ATS Checker flow or selects a structured resume version from the Resume Builder.
2. User pastes a job description, uploads a text-readable file, or chooses a saved job description.
3. User runs an analysis.
4. dawn returns:
   - Overall score from 0–100.
   - Keyword match score.
   - Skills match score.
   - Experience alignment score.
   - Formatting/readability score.
   - Missing and matched keywords.
   - Weak or missing resume sections.
   - Actionable recommendations with severity and rationale.
5. User reviews recommendations and may apply safe, section-level suggestions only after confirmation.
6. User reruns the analysis and compares versions or returns to the builder to edit the resume.

### 3.6 Mobile quick scan

1. User signs in on mobile.
2. User selects a saved resume or pastes a job description.
3. User starts a scan and sees progress/status.
4. User reviews score, top issues, and history.
5. User can make small edits, save a new version, and open the full editor on web when necessary.

## 4. Product requirements

### 4.1 Authentication and account

- Register, login, logout, refresh session, and get current user.
- Passwords must be hashed with Argon2id or bcrypt.
- Short-lived access JWT plus refresh-token rotation/revocation.
- Refresh tokens must be stored hashed server-side and never returned in logs.
- Email verification and password reset are recommended but may be deferred behind feature flags.
- Users can delete their account and associated data.
- API responses must never expose password hashes, refresh-token hashes, or provider secrets.

### 4.2 Resume management

- Create, read, update, duplicate, archive, and delete resumes.
- Treat an uploaded resume and a builder-created resume as distinct source types that can be linked intentionally.
- Preserve the original uploaded file, extracted text, and extraction warnings.
- Autosave drafts with optimistic UI where safe.
- Keep a revision history or immutable analysis snapshot for each completed scan.
- Store resume content as validated structured JSON, not only as rendered HTML.
- Support plain-text extraction for analysis.
- Store template and layout metadata separately from content.
- Every resume is private to its owner by default.

### 4.3 Job descriptions

- Create, read, update, archive, and delete job descriptions.
- Accept pasted text and text-extractable file uploads.
- Normalize text while preserving the original source.
- Extract title, company, location, seniority, skills, responsibilities, and qualifications when possible.
- Keep the original job description so analysis can be reproduced.

### 4.4 ATS analysis

- The ATS Checker must accept a resume upload and show a preview before analysis begins.
- The user must be able to analyze the uploaded source directly without first rebuilding it in the editor.
- Create an asynchronous analysis job.
- Return job status: \`queued\`, \`processing\`, \`completed\`, \`failed\`, or \`cancelled\`.
- Analysis must be deterministic for the same inputs and scoring configuration where possible.
- Store the scoring version and AI prompt/model metadata for auditability.
- Recommendations must cite the affected resume section and explain the change.
- AI output must be schema-validated before it reaches a client.
- The system must distinguish extracted evidence from generated recommendations.
- Never invent a user's employment, education, skills, or achievements. Generated text must be clearly marked for review.

### 4.5 Resume builder and templates

- The builder must work from a blank structured resume without requiring a file upload.
- Users must be able to complete and revisit Heading, Education, Experience, Skills, Summary, and Finalize stages.
- The stepper must communicate progress without presenting completion as a hiring or ATS prediction.
- Education and Experience are repeatable entries with accessible add, edit, delete, and reorder controls.
- MVP includes at least two curated ATS-safe templates with faithful thumbnails.
- Template presentation is driven by a registry with stable keys, tags, header and heading styles, column count, and ATS-safety metadata; the API validates keys against that registry.
- Templates must use a predictable reading order, standard headings, selectable text, and conservative typography.
- Avoid tables, text boxes, headers/footers for critical information, icons as the only labels, and multi-column layouts in ATS-safe templates.
- Allow template, accent, typography, density, numeric section spacing (8–28 pt), paragraph spacing (0–10 pt), line spacing (1.1–1.8), and section-order changes without altering semantic content.
- Store spellcheck language, ignored rule IDs, and dictionary words in presentation settings, never in ResumeContent; applying a suggestion must require an explicit user action.
- Normalize legacy Tight/Standard/Generous spacing keys when loading saved builder layouts so existing resumes remain readable.
- Provide live print/page preview before export.
- Provide authenticated, ownership-checked spelling and grammar checks for selected
  builder fields through a private self-hosted LanguageTool service; never send
  resume text to the public LanguageTool API.
- MVP export formats are PDF and DOCX, with plain-text export as an ATS fallback.
- Keep export rendering behind a template/format adapter so additional formats do not change the resume schema.
- Keep editor-only placeholders, missing-detail warnings, and AI metadata out of saved facts, ATS inputs, previews, and exports.

### 4.6 Resume Checker

- Resume Checker is a standalone health audit and does not require a job description.
- Accept uploaded PDF, DOCX, and TXT resumes plus saved imported and Builder resumes.
- Preserve the source file and analyze an immutable resume version.
- Return Document Synopsis, Data Identification, Lexical Analysis, and Semantic Analysis.
- Combine deterministic measurements with schema-validated AI semantic findings.
- Store raw metrics, normalized section scores, overall score, grade, scorer version, parser version, evidence, and recommendations.
- Show confidence and unavailable states when a parser or AI provider cannot support a finding.
- Never expose unmasked resume contact data to another user or treat missing evidence as proof that the user lacks a skill.
- Allow the user to open the resume in Builder or continue to the job-specific ATS Checker.

### 4.7 Notifications and errors

- Show clear scan progress and retry states.
- Display field-level validation errors.
- Use a consistent API error envelope.
- Do not expose raw AI provider errors, stack traces, SQL errors, or secrets to clients.

## 5. Recommended scoring model

The initial score should be explainable and rule-based where possible, with AI used for extraction and language recommendations.

| Category | Weight | Examples |
|---|---:|---|
| Keyword alignment | 30 | Required skills, tools, domain terms, title variants |
| Skills and experience evidence | 25 | Evidence of required capabilities and seniority |
| Achievements and clarity | 20 | Action verbs, measurable outcomes, concise bullets |
| Structure and ATS readability | 15 | Sections, dates, parsing order, contact information |
| Job-description coverage | 10 | Responsibilities and qualifications represented |

The API should persist the score breakdown and scoring configuration version. Weights must be configurable so the algorithm can evolve without rewriting historical results.

### 5.1 Standalone Resume Checker scoring

Resume Checker uses a separate, no-job-required score:

| Category | Default weight |
|---|---:|
| Document Synopsis | 20% |
| Data Identification | 25% |
| Lexical Analysis | 25% |
| Semantic Analysis | 30% |

The report stores raw measurements, normalized section scores, grade thresholds, parser/scorer versions, AI confidence, evidence, and recommendations. File facts and lexical measurements should remain deterministic; AI should interpret semantic evidence and must not invent resume facts.

## 6. High-level architecture

\`\`\`text
                 +----------------------+
                 |  Web app (React)     |
                 +----------+-----------+
                            |
                 +----------v-----------+
                 | API (Express/Node)   |
                 | Auth, CRUD, analysis  |
                 +----+------------+-----+
                      |            |
             +--------v--+   +-----v---------+
             | PostgreSQL |   | AI provider   |
             | Prisma ORM |   | adapter       |
             +-----------+   +---------------+
                      |
                 +----v-------------+
                 | Object storage   |
                 | uploads/exports  |
                 +------------------+

                 +----------------------+
                 | Mobile (Expo RN)     |
                 +----------+-----------+
                            |
                            +----------> same API
\`\`\`

The API must own business rules, authorization, scoring, file handling, and AI-provider integration. Clients must not call the AI provider directly.

## 7. Repository specifications

### 7.1 Web repository

Suggested name: \`dawn-web\`

Required stack:

- React + TypeScript.
- React Router for routing and protected routes.
- TanStack React Query for server state, caching, mutations, and polling.
- shadcn/ui initialized with preset \`b2DLT4EIS\`.
- A Vite-based build is recommended unless a deployment constraint requires another React framework.
- Form library and schema validation: React Hook Form + Zod recommended.
- PDF preview/export integration should be isolated behind a small adapter.

Core routes:

- \`/\` — marketing or redirect to dashboard.
- \`/login\`, \`/register\`, \`/forgot-password\`.
- \`/app\` — authenticated dashboard.
- \`/app/resumes\` — resume library.
- \`/app/resumes/new\` — create resume.
- \`/app/resumes/:resumeId/build/:stage\` — guided resume builder stage.
- \`/app/resumes/:resumeId/preview\` — preview/export.
- \`/app/jobs\` — job-description library.
- \`/app/jobs/:jobId\` — job description details.
- \`/app/check\` — choose resume and job, start analysis.
- \`/app/analyses/:analysisId\` — analysis report.
- \`/app/settings\` — profile, security, and data deletion.

Web UX requirements:

- Responsive layout with desktop-first editor and usable tablet/mobile views.
- Accessible keyboard navigation, labels, focus states, and color contrast.
- Autosave status must be visible and recoverable after network failure.
- Analysis report should make the top three actions obvious.
- Use skeletons for loading, empty states for new accounts, and error boundaries for page-level failures.

Suggested feature modules:

\`\`\`text
src/
  app/             router, providers, auth bootstrap
  components/      shared UI and shadcn components
  features/
    auth/
    dashboard/
    resume-builder/
    jobs/
    analyses/
    exports/
  lib/              api client, query client, validation, utilities
  templates/        ATS-safe resume templates
  types/            generated/shared API types
\`\`\`

### 7.2 API repository

Suggested name: \`dawn-api\`

Required stack:

- Node.js + TypeScript.
- Express.
- JWT access and refresh-token authentication.
- Prisma ORM.
- PostgreSQL.
- Zod or equivalent request/response validation.
- Structured logging and request IDs.
- OpenAPI documentation recommended from the first public endpoint.

Recommended modules:

\`\`\`text
src/
  config/
  middleware/       auth, error handling, request ID, rate limits
  modules/
    auth/
    users/
    resumes/
    jobs/
    analyses/
    exports/
    uploads/
  integrations/
    ai/
    storage/
  shared/
  server.ts
prisma/
  schema.prisma
  migrations/
  seed.ts
\`\`\`

API conventions:

- Prefix routes with \`/v1\`.
- Use JSON and ISO-8601 timestamps.
- Use cursor or page-based pagination for libraries and histories.
- Use idempotency keys for analysis creation and export jobs where duplicate requests are possible.
- Return a consistent error shape:

\`\`\`json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request is invalid.",
    "requestId": "req_123",
    "fields": { "email": "Invalid email address" }
  }
}
\`\`\`

Analysis execution should be asynchronous. For the first implementation, a database-backed job table plus a worker process is sufficient. A queue such as BullMQ/Redis can be added when workload requires it; do not make Redis a hard MVP dependency unless background throughput requires it.

### 7.3 Mobile repository

Suggested name: \`dawn-mobile\`

Required stack:

- React Native + Expo.
- TypeScript.
- Expo Router recommended for file-based navigation, unless React Navigation is selected for a specific constraint.
- TanStack React Query for server state, matching the web client.
- Secure token storage using \`expo-secure-store\`.
- React Hook Form + Zod recommended for forms shared conceptually with web.

Primary mobile screens:

- Auth: welcome, login, register, reset password.
- Home: current best resume score, recent analyses, quick actions.
- Resumes: list, details, lightweight edit, duplicate/archive.
- Jobs: list, paste job description, details.
- Scan setup: select resume + job description.
- Analysis: score, top recommendations, matched/missing keywords, history.
- Profile/settings: account, sign out, delete account, app version.

Mobile scope limits:

- Provide a focused, section-based editor rather than duplicating the full desktop canvas.
- Use deep links to open a specific resume or analysis.
- Support offline read-only access to recently cached data; edits and scans require connectivity.
- Keep file upload and PDF preview behind platform-tested adapters.

## 8. Data model

The following entities are the initial Prisma model. Exact field names may change during implementation.

- \`User\`: id, email, passwordHash, name, role, createdAt, updatedAt, deletedAt.
- \`RefreshToken\`: id, userId, tokenHash, expiresAt, revokedAt, createdAt, deviceName.
- \`UserPreference\`: userId, targetRole, experienceLevel, industry, locale, timezone.
- \`Resume\`: id, userId, name, sourceType (\`BUILDER\` for structured resumes or \`IMPORTED\` for preserved uploaded originals), contentJson, layoutJson, plainText, status, createdAt, updatedAt, archivedAt.
- \`ResumeFile\`: id, resumeId, fileName, mimeType, format, storageKey, sizeBytes, pageCount, extractedText, extractionStatus, extractionWarningsJson, createdAt.
- \`ResumeVersion\`: id, resumeId, versionNumber, contentJson, layoutJson, plainText, createdAt, createdBy.
- \`JobDescription\`: id, userId, title, company, sourceText, normalizedText, metadataJson, createdAt, updatedAt, archivedAt.
- \`Analysis\`: id, userId, resumeId, resumeVersionId, jobDescriptionId, status, overallScore, scoreBreakdownJson, matchedKeywordsJson, missingKeywordsJson, recommendationsJson, scoringVersion, aiMetadataJson, startedAt, completedAt, errorCode.
- \`AnalysisJob\`: id, analysisId, status, attempts, availableAt, lockedAt, completedAt, lastError.
- \`ExportJob\`: id, userId, resumeId, resumeVersionId, format, status, storageKey, errorCode, createdAt, completedAt.
- \`AuditEvent\`: id, userId, action, entityType, entityId, metadataJson, createdAt.

Security and integrity requirements:

- Add indexes for user ownership, resume updated time, analysis status, and job availability.
- Enforce ownership checks in service methods, not only in route handlers.
- Use transactions for refresh-token rotation, resume version creation, and analysis completion.
- Use soft deletion where recovery/audit matters; permanently delete secrets and user data according to the account-deletion policy.

### Resume Checker entities

- ResumeCheck: id, userId, resumeId, resumeVersionId, status, overallScore, grade, scoringVersion, parserVersion, documentSynopsisJson, dataIdentificationJson, lexicalAnalysisJson, semanticAnalysisJson, recommendationsJson, aiMetadataJson, startedAt, completedAt, errorCode, createdAt, updatedAt.
- ResumeCheckJob: id, resumeCheckId, status, attempts, availableAt, lockedAt, completedAt, lastError.

Resume Checker reports must reference an immutable ResumeVersion so later edits cannot mutate historical results. Add indexes for user ownership, resume history, and queued job availability.

## 9. API surface

### Auth

- \`POST /v1/auth/register\`
- \`POST /v1/auth/login\`
- \`POST /v1/auth/refresh\`
- \`POST /v1/auth/logout\`
- \`GET /v1/auth/me\`
- \`POST /v1/auth/forgot-password\`
- \`POST /v1/auth/reset-password\`

### Resumes

- \`GET /v1/resumes\`
- \`POST /v1/resumes\`
- \`GET /v1/resumes/:resumeId\`
- \`PATCH /v1/resumes/:resumeId\`
- \`GET /v1/resumes/:resumeId/preview\`
- \`POST /v1/resumes/:resumeId/duplicate\`
- \`POST /v1/resumes/:resumeId/versions\`
- \`GET /v1/resumes/:resumeId/versions\`
- \`POST /v1/resumes/:resumeId/archive\`
- \`DELETE /v1/resumes/:resumeId\`

Builder-specific AI and export capabilities are described in
`docs/features/resume-builder.md` and must operate on validated builder content.

### Imported resume sources

- \`GET /v1/resume-sources\`
- \`POST /v1/resume-sources/uploads\`
- \`GET /v1/resume-sources/:resumeId/preview\`
- \`GET /v1/resume-sources/:resumeId/source-file\`
- \`GET /v1/resume-sources/:resumeId/source-preview\` (DOCX visual preview where supported)

### Resume Checker

- POST /v1/resume-checks
- GET /v1/resume-checks
- GET /v1/resume-checks/:checkId
- GET /v1/resume-checks/:checkId/status
- POST /v1/resume-checks/:checkId/retry
- POST /v1/resume-checks/:checkId/cancel

### Job descriptions

- \`GET /v1/jobs\`
- \`POST /v1/jobs\`
- \`GET /v1/jobs/:jobId\`
- \`PATCH /v1/jobs/:jobId\`
- \`POST /v1/jobs/:jobId/extract\`
- \`DELETE /v1/jobs/:jobId\`

### Analyses

- \`POST /v1/analyses\`
- \`GET /v1/analyses\`
- \`GET /v1/analyses/:analysisId\`
- \`GET /v1/analyses/:analysisId/status\`
- \`POST /v1/analyses/:analysisId/cancel\`
- \`POST /v1/analyses/:analysisId/retry\`

### Exports and uploads

- \`POST /v1/exports\`
- \`GET /v1/exports/:exportId\`
- \`POST /v1/uploads/presign\`
- \`POST /v1/uploads/complete\`

## 10. AI integration

Implement an internal provider interface so the product is not coupled to one vendor:

\`\`\`ts
interface ResumeAiProvider {
  extractJobDescription(input: string): Promise<JobExtraction>;
  analyzeResume(input: AnalysisInput): Promise<AiAnalysisResult>;
  suggestRewrite(input: RewriteInput): Promise<RewriteSuggestion>;
}
\`\`\`

Requirements:

- Provider credentials exist only in the API environment.
- Prompts and output schemas are versioned in source control.
- Use structured output / JSON schema validation.
- Add timeouts, retries with backoff, provider error mapping, and usage logging without storing sensitive prompt content unnecessarily.
- Redact or minimize personal data sent to providers where feasible.
- Make provider/model configurable per environment.
- Do not use AI output as the sole source of the ATS score; combine it with deterministic checks.
- Make a mock AI provider required for deterministic local tests and demos.

## 11. Security, privacy, and compliance baseline

- TLS in all deployed environments.
- Secure, HTTP-only, same-site refresh cookies are preferred for web; mobile may use a secure token flow.
- CORS allowlist per environment.
- Rate-limit login, password reset, upload, analysis, and AI rewrite endpoints.
- Validate file type, size, extension, and content; scan uploads before processing where infrastructure permits.
- Never execute uploaded files.
- Encrypt sensitive data at rest through the database/object-storage provider.
- Apply retention rules to uploaded resumes, generated exports, prompts, and analysis metadata.
- Provide a privacy policy and explicit consent before processing resume data with an external AI provider.
- Add security headers, dependency scanning, secret scanning, and production error monitoring.

## 12. Testing and quality gates

### API

- Unit tests for scoring, normalization, authorization, and token rotation.
- Integration tests against a disposable PostgreSQL database.
- Contract tests for client-facing API schemas.
- Tests for duplicate requests, job retries, failed AI responses, and ownership violations.

### Web and mobile

- Component tests for forms, resume sections, score cards, and error states.
- End-to-end coverage for register/login, create resume, create job, run analysis, edit, and export.
- Accessibility checks for primary flows.
- Test responsive breakpoints on web and representative iOS/Android sizes.

### Definition of done for an MVP feature

- Authenticated and authorized end-to-end behavior works through API and at least one client.
- Loading, empty, validation, error, retry, and success states are implemented.
- Data is validated at the API boundary and persisted with a migration.
- Tests cover the main success path and at least one failure path.
- Logs include a request ID and do not include secrets or full resume text by default.

## 13. Environments and delivery

Each repository should include:

- \`.env.example\` with documented, non-secret variable names.
- Local development instructions.
- Formatting, linting, type checking, test, and build scripts.
- CI checks on every pull request.
- Preview/staging environment configuration.
- Production deployment instructions and rollback notes.

Suggested environments:

- \`local\`: local PostgreSQL and mock AI provider.
- \`development\`: shared development API and database.
- \`staging\`: production-like infrastructure with test AI credentials.
- \`production\`: isolated database, object storage, secrets, monitoring, and backups.

## 14. Seed data

The API seed script should create:

- A demo user with a clearly documented local-only password.
- 3–5 realistic resumes across software engineering, product/design, marketing, and operations.
- 5–8 job descriptions with different seniority levels.
- Completed analyses showing high, medium, and low matches.
- Example recommendations, matched keywords, missing keywords, and score breakdowns.
- At least one archived resume and one analysis in a failed/retry state for UI testing.

Seed data must be safe to run repeatedly in local environments and must never run automatically against production.

## 15. Delivery phases

### Phase 0 — Foundation

- Create the three repositories and baseline CI.
- Configure TypeScript, linting, formatting, environment validation, and local PostgreSQL.
- Add Prisma schema, migrations, seed script, Express health endpoint, and client API shells.
- Initialize shadcn/ui with preset \`b2DLT4EIS\`.

### Phase 1 — Identity and core CRUD

- Implement auth and session lifecycle.
- Implement user profile/preferences.
- Implement resume and job-description CRUD.
- Add dashboard, resume library, job library, and mobile sign-in/library screens.

### Phase 2 — Resume builder

- Implement the guided web editor with Heading, Education, Experience, Skills, Summary, and Finalize stages, autosave, and accessible repeatable-entry controls.
- Add the shared structured-content contract, paper preview, versioning, and two curated ATS-safe templates.
- Add grounded skill/summary assistance with explicit review and acceptance; mobile section-based editing follows the web foundation.
- Add PDF/DOCX export jobs and download flow, with plain-text fallback.

### Phase 3 — Standalone Resume Checker

- Implement standalone resume-check records and database-backed jobs.
- Add deterministic Document Synopsis, Data Identification, and Lexical Analysis.
- Add report UI with grade, four section scores, evidence, recommendations, and history.
- Add semantic AI contract, schema validation, confidence, and deterministic fallback.

### Phase 4 — ATS analysis

- Implement resume upload, source-file preservation, preview, deterministic extraction, and scoring.
- Add AI provider adapter and schema-validated recommendations.
- Add asynchronous analysis jobs, polling, retry/cancel, report UI, and score history.
- Add explicit imported-resume-to-builder conversion with a review step.

### Phase 5 — Hardening

- Add security controls, upload scanning, retention/deletion flow, observability, accessibility, performance testing, and deployment runbooks.
- Validate on representative resumes and job descriptions.

## 16. Open decisions to confirm

These do not block the initial repository setup, but they should be decided before production implementation:

1. Which AI provider(s) and models should be supported first?
2. Should web authentication use HTTP-only cookies, bearer tokens, or both?
3. Which file formats are required for import/export in MVP: PDF, DOCX, TXT, or all three?
4. Should AI-generated rewrites be enabled in MVP, or should MVP provide recommendations only?
5. Which deployment target and object storage should be used?
6. Is email verification required before a user can run an analysis?
7. Are billing, usage quotas, analytics, and admin tooling intentionally out of scope for the first release?
8. Should the mobile app support native document/file picking in the first release, or only pasted text and saved content?

## 17. Acceptance criteria for the first usable release

- A new user can register, log in, create a resume, and edit all MVP sections.
- The user can upload an existing resume, see its preview, save a job description, run an analysis, and see a completed report with score breakdown, matched/missing keywords, and recommendations.
- The user can run a separate Resume Checker without a job description and receive Document Synopsis, Data Identification, Lexical Analysis, and Semantic Analysis.
- The user can also open the separate Resume Builder, complete the six guided stages, choose a modern design, preview it, and download PDF and DOCX files.
- Resume Builder keeps editor placeholders, missing-detail prompts, internal library names, and AI metadata out of document content and exports.
- The user can modify the resume, create a new version, rerun the analysis, and compare the result.
- The user can export a readable ATS-safe PDF.
- The same account and data are accessible from web and mobile.
- Unauthorized users cannot access another user's resume, job description, upload, export, or analysis.
- Local setup works from documented steps with seeded sample data and a mock AI provider.
- CI passes formatting, linting, type checking, tests, and production builds for all three repositories.
