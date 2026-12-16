# dawn API

The API behind dawn's Resume Builder, ATS Checker, Resume Checker, Applications tracker, and cover letters.

## Stack

- Node.js + TypeScript
- Express
- Prisma + PostgreSQL
- JWT access tokens with HttpOnly refresh cookies and CSRF protection (web), or body refresh tokens (mobile)
- Provider-agnostic AI adapter
- Zod request validation
- PDF, DOCX, and TXT resume upload and text extraction
- Headless Chromium (Puppeteer) for resume and cover letter PDFs

## Local setup

1. Copy `.env.example` to `.env`.
2. Set `POSTGRES_PASSWORD` in `.env` and use the same password in `DATABASE_URL`. Generate the two JWT secrets as the comments in `.env.example` describe.
3. Start PostgreSQL with Docker Compose:

   ```powershell
   docker compose up -d db
   ```

   Changing `POSTGRES_PASSWORD` does not change the password of a database in an existing Docker volume. Update the password inside PostgreSQL separately, or use a new volume when you intentionally want a fresh local database.

4. Install dependencies: `npm install`.
5. Generate the Prisma client: `npm run prisma:generate`.
6. Apply the migrations: `npx prisma migrate deploy`. While changing the schema, use `npm run prisma:migrate -- --name <change>` to create a new migration.
7. Seed the demo account: `npm run prisma:seed` (needs `SEED_DEMO_PASSWORD`).
8. Start the API: `npm run dev`.

The API runs at `http://127.0.0.1:4000`.

Uploaded resume files and profile photos are stored under `UPLOAD_DIR` by default (`STORAGE_DRIVER=local`). Configure `UPLOAD_DIR`, `MAX_UPLOAD_BYTES`, and `MAX_RESUME_PAGES` in `.env` as needed.

On hosts whose disk is wiped on redeploy or restart (such as Render), use a private Supabase Storage bucket instead: create a bucket (default name `uploads`) and leave it private, then set `STORAGE_DRIVER=supabase`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` (Project Settings → API), plus `SUPABASE_STORAGE_BUCKET` if the bucket has another name. The service role key bypasses Supabase's access rules, so keep it in the API's environment only. Files are still served through the API after its ownership checks; the bucket is never read by the browser. Switching drivers does not copy existing files.

## AI provider

| Setting | Purpose |
| --- | --- |
| `AI_PROVIDER` | `mock` (default) gives deterministic local results. `openai-compatible` calls a `/chat/completions` endpoint. |
| `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` | Required for `openai-compatible`. |
| `AI_TIMEOUT_MS` | Request timeout (default 30000). |
| `AI_MAX_OUTPUT_TOKENS`, `AI_REASONING_EFFORT` | Optional. Reasoning models such as `openai/gpt-oss-20b` on Groq spend part of their answer limit thinking, so long answers like resume imports can be cut off. Leave both blank for models that do not reason; some providers reject `AI_REASONING_EFFORT`. |
| `AI_DAILY_QUOTA` | AI requests per user per 24 hours, counting analyses, resume checks, and other AI calls (default 20). |
| `AI_WORK_CONCURRENCY`, `AI_WORK_MAX_QUEUE` | How many AI calls run at once and how many may wait (defaults 3 and 20). |

What the AI does:

- **Job-match checks and resume checks**: the AI result is blended with deterministic scoring. See [ATS Checker](../docs/features/ats-checker.md) and [Resume Checker](../docs/features/resume-checker.md).
- **Builder suggestions**: skills, summary drafts, and experience bullets. Bullet suggestions get the job title, employer, employment type, tense, the entry's existing bullets, the rest of the resume, and the user's industry and experience level.
- **Import to Builder**: sorts uploaded resume text into sections. Every value must appear in the file.
- **Tailoring**: rewords existing bullets to use a job keyword without adding numbers or names.
- **Cover letters**: drafts paragraphs that are checked sentence by sentence against the resume.
- **Saved jobs**: reads the title, company, and other details from a job description.

Every AI response is schema-validated, then checked on the server before it reaches the client. When the real provider is unavailable, each feature falls back to rule-based results with a safe `notice`, so the app stays usable. For a real provider, verify that `AI_BASE_URL` exposes `/chat/completions`, that `AI_API_KEY` is valid for that host, and that `AI_MODEL` is available to that key. Authentication, endpoint, rate-limit, timeout, cut-off answer, and network failures are recoverable API errors and never expose provider credentials or stack traces to the client.

## Spellcheck

Builder spellcheck uses a private, self-hosted LanguageTool service at `LANGUAGETOOL_URL` (default `http://localhost:8010`). Resume text is never sent to LanguageTool's public service. Requests are limited by `SPELLCHECK_RATE_LIMIT_PER_MINUTE`.

## Endpoints

All `/v1` routes except register, login, refresh, logout, CSRF, and the token-protected print routes need a signed-in user, and every resource is scoped to its owner.

### Health and auth

- `GET /health`
- `POST /v1/auth/register`, `POST /v1/auth/login`, `POST /v1/auth/refresh`, `POST /v1/auth/logout`
- `GET /v1/auth/csrf`

The web app keeps its refresh token in an HttpOnly cookie, and refresh and logout need a CSRF token. The mobile app sends `x-auth-transport: token` instead: register, login, and refresh then return `refreshToken` in the body and set no cookie, and refresh and logout read `{ "refreshToken": "..." }` from the body with no CSRF check. An optional `x-device-name` header labels the session. When the mobile app changes the password, it sends its refresh token in `x-refresh-token` so that its own session stays signed in.

- `GET /v1/auth/me` — the user and their career preferences
- `PATCH /v1/auth/me` — name and career preferences (target role, experience level, industry)
- `POST /v1/auth/password` — checks the current password and signs out other sessions
- `DELETE /v1/auth/me` — needs the password and the word `DELETE`; removes everything the user owns, including uploaded files

### Resume Builder (`/v1/resumes`)

- `GET /`, `POST /` — list or create Builder resumes. `POST` accepts `{ name, content?, layout? }` and optionally `importedFromResumeId` or `tailoredFromAnalysisId` (not both).
- `GET /:resumeId`, `PATCH /:resumeId`, `DELETE /:resumeId` (archives the resume)
- `GET /:resumeId/preview`
- `GET /:resumeId/versions`, `POST /:resumeId/versions`
- `POST /:resumeId/validate` — content issues such as placeholders, duplicate bullets, and bullets that only repeat the job title
- `POST /:resumeId/spellcheck`
- `GET /:resumeId/health`, `POST /:resumeId/health/review` — the Builder's resume health lenses and AI review
- `POST /:resumeId/ai/skill-suggestions`
- `POST /:resumeId/ai/summary-suggestions`
- `POST /:resumeId/ai/experience-suggestions` — body: `{ jobTitle?, employer?, employmentType?, current?, bullets? }`
- `GET /:resumeId/photo` — the profile photo as `image/jpeg`, or 204 when there is none
- `PUT /:resumeId/photo` — multipart field `photo`: a JPEG of at most 1 MB and 64–2048 px a side (the web app crops and re-encodes photos to 512 px first); 30 per user per hour
- `DELETE /:resumeId/photo` — also happens when the resume is deleted
- `POST /:resumeId/print-token` — a two-minute token scoped to one resume, and the web print page address that uses it (the mobile preview opens it)
- `GET /:resumeId/print-data` — needs the print token; no user session. Includes the photo as a data URL.
- `POST /:resumeId/export/pdf` — 10 per user per 10 minutes

### Uploaded resumes (`/v1/resume-sources`)

- `GET /`
- `POST /uploads` — multipart field `file`; 10 per user per hour
- `GET /:resumeId/preview`, `GET /:resumeId/source-file`, `GET /:resumeId/source-preview`
- `POST /:resumeId/builder-import/preview` — reads an upload into Builder sections without saving anything; 20 per user per hour

### Jobs and applications (`/v1/jobs`)

- `GET /`, `POST /` — saved jobs with their application details, the resume sent, the best finished check, and the cover letter id
- `GET /:jobId` (includes the stage timeline), `PATCH /:jobId`, `DELETE /:jobId` (archives the job)
- `PATCH /:jobId/application` — stage, applied and follow-up dates, notes, and the resume sent
- `POST /:jobId/extract` — reads the title, company, and other details from the saved description

### Job-match analyses (`/v1/analyses`)

- `POST /` — `{ resumeId, jobDescriptionId, resumeVersionId? }` for an uploaded or Builder resume; returns `202 Accepted`
- `GET /` — filter by `jobDescriptionId` or `resumeId`
- `GET /:analysisId`, `GET /:analysisId/status`
- `POST /:analysisId/retry`, `POST /:analysisId/cancel`
- `POST /:analysisId/tailor/suggestions` — Builder resumes only; 20 per user per hour

### Resume checks (`/v1/resume-checks`)

- `POST /` — uploaded resumes only; returns `202 Accepted`
- `GET /`, `GET /:resumeCheckId`, `GET /:resumeCheckId/status`
- `POST /:resumeCheckId/retry`, `POST /:resumeCheckId/cancel`

### Cover letters (`/v1/cover-letters`)

- `GET /:jobId` — the saved letter, the job, and a suggested resume
- `GET /:jobId/sender` — name, contact line, font, and accent for the preview
- `POST /:jobId/draft` — an unsaved AI or template draft; 20 per user per hour
- `PUT /:jobId` (up to 8,000 characters), `DELETE /:jobId`
- `POST /:jobId/export/pdf`
- `GET /:jobId/print-data` — needs a cover-letter print token

Analysis and resume-check creation return `202 Accepted`; poll the status endpoint until the status is `COMPLETED` or `FAILED`.

## Resume Builder details

Builder routes accept owner-scoped structured content. Update with any of `name`, `content`, `layout`, and optionally `expectedUpdatedAt` for optimistic concurrency. Content and layout are validated separately, and every created resume receives an initial draft version. `POST /v1/resumes/:resumeId/versions` creates an immutable snapshot with an optional `label`. Preview responses contain only saved resume content and presentation settings; editor placeholders and internal library names are not rendered as document content.

AI suggestion responses are transient, marked `reviewRequired`, and never saved by the suggestion endpoints. They include a `source` of `provider`, `deterministic`, or `deterministic-fallback`; fallback responses include a safe `notice`. The client shows the suggestions for review and saves an accepted one through the normal resume update endpoint.

PDF export opens the web app's `/print/resume/:id` route in headless Chromium. That page renders the same `BuilderResumePaper` component used by the editor. The API signs a two-minute token scoped to the resume; the print page uses that token to fetch its content and layout without an access or refresh session token. CSS `@page` is the sole PDF margin source, with margins read from the saved layout. Cover letter PDFs use the same renderer with their own token.

### PDF deployment requirements

- Set `WEB_APP_URL` to the deployed web origin reachable from the API container or host. Set `CORS_ORIGIN` to include that origin.
- Build the web app with `VITE_API_URL` pointing to an API address reachable by the Chromium process running inside the API environment. `localhost` is only correct when both processes share that network namespace.
- Install a Puppeteer-compatible Chromium build and its operating-system libraries. Puppeteer can download its matching browser during dependency installation; when supplying a system browser, set `PUPPETEER_EXECUTABLE_PATH` to its executable. Linux images need Chromium's shared libraries for NSS/NSPR, GTK/ATK, GBM, Cairo, Pango, and fontconfig, plus usable system fonts. PDF generation launches Chromium with `--no-sandbox` and `--disable-setuid-sandbox`, so isolate the API container appropriately.
- `api/.puppeteerrc.cjs` stores Puppeteer's Chrome in `api/.cache/puppeteer`, inside the project, because hosts such as Render keep only the project folder between build and run. On Render, use the build command `npm ci --include=dev && npx puppeteer browsers install chrome && npm run build`, and after changing it, deploy with **Clear build cache & deploy**.

### PDF visual regression test

With the API, database, web app, and a seeded demo account running, install the Playwright test browser with `npx playwright install chromium`, then use `npm run test:pdf`. The test creates and removes temporary resumes, exports their PDFs, checks page counts, and compares screenshots of the shared print-route renderer. The photo cases also upload a profile photo and check that it is embedded in the PDF (or left out, for Clarity). The whole suite exports more PDFs than the limit of 10 per user per 10 minutes, so run it in parts with `-g` (for example `-g "profile photo"`) or restart the API between parts; the limit is kept in memory. Set `E2E_API_URL`, `E2E_WEB_URL`, `E2E_EMAIL`, and `E2E_PASSWORD` to override the local defaults. Regenerate reference images with `npx playwright test --config playwright.config.ts --update-snapshots`.

## Background work

Analyses and resume checks run as database-backed jobs with retry, cancel, and recovery of work interrupted by a restart. Each AI call goes through one shared limiter (`AI_WORK_CONCURRENCY`, `AI_WORK_MAX_QUEUE`) and counts toward `AI_DAILY_QUOTA`.
