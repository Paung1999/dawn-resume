# dawn API

The API for dawn's guided Resume Builder, AI-powered ATS Checker, and Resume Checker.

## Stack

- Node.js + TypeScript
- Express
- Prisma + PostgreSQL
- JWT access/refresh authentication
- Provider-agnostic AI adapter
- Zod request validation
- PDF, DOCX, and TXT resume upload/extraction for the ATS Checker

## Local setup

1. Copy .env.example to .env.
2. Set `POSTGRES_PASSWORD` in `.env` and use the same password in `DATABASE_URL`.
3. Start PostgreSQL with Docker Compose:

   docker compose up -d db

Changing `POSTGRES_PASSWORD` does not change the password of a database in an
existing Docker volume. Update the password inside PostgreSQL separately, or use a
new volume when you intentionally want a fresh local database.

4. Install dependencies: npm install.
5. Generate Prisma client: npm run prisma:generate.
6. Apply a migration: npm run prisma:migrate -- --name init.
7. Seed local sample data: npm run prisma:seed.
8. Start the API: npm run dev.

The API runs at http://127.0.0.1:4000.

Resume uploads are stored under `UPLOAD_DIR` during local development. Configure `UPLOAD_DIR`, `MAX_UPLOAD_BYTES`, and `MAX_RESUME_PAGES` in `.env` as needed. Production should replace local storage with object storage while keeping the same API contract.

## AI analysis

Every analysis calls ResumeAiProvider.analyzeResume.

- AI_PROVIDER=mock provides deterministic local fixture output.
- AI_PROVIDER=openai-compatible calls an OpenAI-compatible /chat/completions endpoint.
- AI_API_KEY and AI_MODEL are required for the real provider.

Builder assistance falls back to clearly labelled deterministic examples when the
configured real provider is unavailable, so the editor remains usable. For local
work, set `AI_PROVIDER=mock` to use deterministic suggestions directly. For a real
provider, verify that `AI_BASE_URL` exposes `/chat/completions`, that `AI_API_KEY` is
valid for that host, and that `AI_MODEL` is available to that key. Authentication,
endpoint, rate-limit, timeout, and network failures remain recoverable API states and
never expose provider credentials or stack traces to the client.

The final score combines deterministic ATS signals with the AI result. AI output is schema-validated before persistence.

## Key endpoints

- GET /health
- POST /v1/auth/register
- POST /v1/auth/login
- POST /v1/auth/refresh
- GET /v1/auth/me
- GET/POST /v1/resumes
- GET/PATCH /v1/resumes/:resumeId
- GET /v1/resumes/:resumeId/preview
- POST /v1/resumes/:resumeId/print-token (short-lived, resume-scoped print token)
- GET /v1/resumes/:resumeId/print-data (requires the print token; no user session)
- POST /v1/resumes/:resumeId/export/pdf
- GET/POST /v1/resumes/:resumeId/versions
- POST /v1/resumes/:resumeId/ai/skill-suggestions
- POST /v1/resumes/:resumeId/ai/summary-suggestions
- DELETE /v1/resumes/:resumeId (archives the builder resume)
- GET /v1/resume-sources
- POST /v1/resume-sources/uploads with multipart field `file`
- GET /v1/resume-sources/:resumeId/preview
- GET /v1/resume-sources/:resumeId/source-file
- GET /v1/resume-sources/:resumeId/source-preview
- GET/POST /v1/jobs
- POST /v1/jobs/:jobId/extract
- POST /v1/analyses
- GET /v1/analyses/:analysisId

Analysis creation returns 202 Accepted; poll the analysis endpoint until its status is COMPLETED or FAILED.

## Resume Builder

Builder resume routes accept authenticated, owner-scoped structured content. Create
with `{ name, content?, layout? }`; update with any of `name`, `content`, `layout`,
and optionally `expectedUpdatedAt` for optimistic concurrency. Content and layout are
validated separately, and every created resume receives an initial draft version.
`POST /v1/resumes/:resumeId/versions` creates an immutable snapshot with an optional
`label`. Preview responses contain only saved resume content and presentation settings;
editor placeholders and internal library names are not rendered as document content.
AI assistance responses are transient, explicitly marked `reviewRequired`, and are
never saved by the suggestion endpoints. They include a `source` of `provider`,
`deterministic`, or `deterministic-fallback`; fallback responses include a safe
`notice` for the client. The client must show the generated text for review and then
use the normal validated resume update endpoint after user acceptance.

PDF export opens the web app's `/print/resume/:id` route in headless Chromium.
That page renders the same `BuilderResumePaper` component used by the editor. The
API signs a two-minute token scoped to the resume; the print page uses that token to
fetch its content and layout without an access or refresh session token. CSS `@page`
is the sole PDF margin source, with margins read from the saved layout.

### PDF deployment requirements

- Set `WEB_APP_URL` to the deployed web origin reachable from the API container or
  host. Set `CORS_ORIGIN` to include that origin.
- Build the web app with `VITE_API_URL` pointing to an API address reachable by the
  Chromium process running inside the API environment. `localhost` is only correct
  when both processes share that network namespace.
- Install a Puppeteer-compatible Chromium build and its operating-system libraries.
  Puppeteer can download its matching browser during dependency installation; when
  supplying a system browser, set `PUPPETEER_EXECUTABLE_PATH` to its executable.
  Linux images need Chromium's shared libraries for NSS/NSPR, GTK/ATK, GBM, Cairo,
  Pango, and fontconfig, plus usable system fonts. PDF generation launches Chromium
  with `--no-sandbox` and `--disable-setuid-sandbox`, so isolate the API container
  appropriately.

### PDF visual regression test

With the API, database, web app, and a seeded demo account running, install the
Playwright test browser with `npx playwright install chromium`, then use
`npm run test:pdf`. The test creates and removes three temporary resumes, exports
their PDFs, checks page counts, and compares screenshots of the shared print-route
renderer. Set
`E2E_API_URL`, `E2E_WEB_URL`, `E2E_EMAIL`, and `E2E_PASSWORD` to override the local
defaults. Regenerate reference images with
`npx playwright test --config playwright.config.ts --update-snapshots`.

## Resume Checker

Resume Checker is the standalone, no-job-required resume-health audit. It returns Document Synopsis, Data Identification, Lexical Analysis, and Semantic Analysis.

- POST /v1/resume-checks
- GET /v1/resume-checks
- GET /v1/resume-checks/:resumeCheckId
- GET /v1/resume-checks/:resumeCheckId/status
- POST /v1/resume-checks/:resumeCheckId/retry
- POST /v1/resume-checks/:resumeCheckId/cancel

Creation returns 202 Accepted. Poll the status endpoint until the check is COMPLETED or FAILED. The mock provider is used by default and still exercises the same schema-validated semantic contract as a real AI provider.
