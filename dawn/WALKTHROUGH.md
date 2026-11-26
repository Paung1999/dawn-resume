# dawn project walkthrough

This file tracks the product that is currently implemented and gives a short path through it.

## Run locally

Run the web app and API separately in two terminals. Keep both terminals open while using Dawn.

- Web: <http://localhost:5173>
- API: <http://localhost:4000>
- API health endpoint: <http://localhost:4000/health>

Start the frontend in one terminal:

```powershell
cd web
npm run dev
```

```powershell
cd api
npm run dev
```

The frontend is at `http://localhost:5173`; the API is at `http://localhost:4000`. Start PostgreSQL with `docker compose up -d db` from `api` before database-backed API flows. On a fresh database, apply migrations with `npx prisma migrate deploy` and create the demo user with `npm run prisma:seed`. More setup detail is in [api/README.md](api/README.md).

## Walkthrough

1. Open the landing page at `/`. It introduces dawn's resume builder, job matching, ATS-aware scoring, and truth-first recommendations.
2. Register or sign in at `/register` or `/login`. The workspace routes require an authenticated user.
3. Start at `/app` for the overview. The app navigation links to Job descriptions, ATS Checker, Resume Checker, Resume Builder, Analysis history, and Settings.
4. In **Resume Builder**, create a structured resume, move through its guided stages, and review the live paper preview. The editor supports layout and typography choices, versions, spellcheck, and AI skill/summary suggestions. Suggestions require user review before they become resume content.
   - To start from an existing resume, use **Already have a resume?** on the template page, or **Edit in Builder** on an uploaded resume in the ATS Checker or Resume Checker. dawn reads the file into Builder sections and shows them next to the original text on a review page. Untick anything you don't want, then create the resume. With a real AI provider the AI also sorts the text, but only values written in the file are kept. The upload itself is never changed.
5. In **Applications**, save a job description. In **ATS Checker**, choose an uploaded or Builder resume (or upload one) and pair it with a saved job description to create a job-specific analysis. From the Builder, use **Check against a job** in the Finalize step. dawn saves a version of a Builder resume as it is checked.
   - On the report for a Builder resume, **Tailor a copy for this job** lists the job's missing keywords, required ones first. Confirm the skills you really have, or use an AI rewording of one of your bullets. A rewording is offered only if it adds no numbers or names that aren't already in the bullet. dawn creates a separate copy for that job; the original resume is not changed.
   - Check the copy with **Check against <job>** from the Builder banner. The report's **Your checks for this job** card charts every check against that job and shows what changed since the previous one.
   - Track each job on **Applications**: change its stage from the dropdown, open **Details** to record the resume you sent (dawn keeps that exact version), the applied and follow-up dates, and notes, and see the stage timeline. Follow-ups that are due show a badge, have their own filter, and appear on the Overview. Tracking is manual; dawn does not read your email.
   - From an application, **Write cover letter** drafts a short letter from your resume. Without an AI provider dawn starts from a template that uses only your real role, results, and the job keywords your resume already has; with one, every sentence is checked and anything not in your resume is removed. Edit it in one text box beside a live preview in your resume's font and colour, then **Copy text** or **Download PDF**.
6. In **Resume Checker**, upload or select an existing PDF, DOCX, or TXT resume. Run a standalone resume health check without needing a job description. The report covers document synopsis, identified data, lexical analysis, and semantic analysis.
7. Open **Analysis history** to revisit job-match results. An analysis includes explainable scoring and recommendations based on resume and job alignment.
8. Use **Settings** to choose a light or dark theme, change your name, set career preferences (target role, experience level, industry), change your password, or sign out. The Builder's AI suggestions use the career preferences when your resume doesn't say. Changing your password signs out your other devices. **Delete account** asks for your password and the word DELETE, then permanently removes the account, every resume and version, uploaded files, saved jobs, and check reports.

## Implemented areas

| Area | Current behavior |
| --- | --- |
| Authentication | Registration, login, refresh, current-user lookup, and protected app routes |
| Account | Profile name, career preferences, password change that signs out other sessions, and permanent account deletion including uploaded files |
| Resume Builder | Structured resume content and layouts, saved versions, preview/PDF export, and reviewed AI assistance |
| Resume uploads | PDF, DOCX, and TXT upload and text extraction |
| Import to Builder | Rule-based reading of an upload into Builder sections, optional grounded AI structuring, and a review page before a new Builder resume is created |
| Job matching | Saved job descriptions and asynchronous resume-to-job analyses for uploaded and Builder resumes |
| Cover letters | One letter per application: a fact-only template or grounded AI draft, a live preview, copy text, and PDF export in the resume's style |
| Application tracking | A stage for every saved job (Saved, Applied, Interview, Offer, Rejected, Withdrawn), applied and follow-up dates, notes, the exact resume version sent, a stage timeline, and an Overview summary |
| Tailoring | Tailored copies of a Builder resume for one job, with confirmed skills and grounded AI bullet rewording, plus score progress across checks for the same job |
| Resume Checker | Asynchronous standalone resume health checks, reports, retry, and cancellation APIs |
| AI | Mock provider for local deterministic behavior; optional OpenAI-compatible provider |
| API | Express + TypeScript, Prisma/PostgreSQL, JWT auth, Zod validation |
| Web | React 19 + TypeScript, Vite, React Router, and TanStack Query |

## Main routes

| Route | Purpose |
| --- | --- |
| `/` | Product landing page |
| `/login`, `/register` | Authentication |
| `/app` | Workspace overview |
| `/app/resumes/new` | Create a resume |
| `/app/resumes/import/:sourceResumeId` | Review an uploaded resume before importing it into the Builder |
| `/app/resumes/:resumeId/build/:stage` | Guided resume editor |
| `/app/jobs` | Applications: saved jobs and their stages (`?stage=` filters, e.g. `followups`) |
| `/app/jobs/:jobId/cover-letter` | Write, preview, copy, and download the cover letter for an application |
| `/app/check` | Resume-to-job ATS analysis setup |
| `/app/analyses` and `/app/analyses/:analysisId` | Analysis history and report |
| `/app/analyses/:analysisId/tailor` | Make a tailored copy of a checked Builder resume |
| `/app/checker` and `/app/checker/:resumeCheckId` | Standalone resume check and report |
| `/app/settings` | Settings |

## API notes

The API is documented in [api/README.md](api/README.md). Most relevant endpoint groups are `/v1/auth`, `/v1/resumes`, `/v1/resume-sources`, `/v1/jobs`, `/v1/analyses`, and `/v1/resume-checks`. Analysis and resume-check creation return `202 Accepted`; clients poll for completion. Local AI defaults to the deterministic mock provider. PostgreSQL must be available and migrations applied for database-backed flows.

## Project map

- `web/src/pages/` — page-level product flows
- `web/src/components/` — shared shell, previews, and UI components
- `web/src/lib/` — API client, auth state, types, and registries
- `api/src/modules/` — auth, resume builder, uploads, jobs, analyses, and resume checks
- `api/src/services/` — AI providers, extraction, storage, and scoring
- `api/prisma/` — database schema, migrations, and seed data
- `docs/features/` — feature-specific design and implementation notes

## Verification snapshot

- Frontend dev server: started; Vite announced `http://localhost:5173/`.
- API dev server: started; server announced `http://localhost:4000`.
- HTTP health/browser checks: not confirmed because local socket access was denied by the execution environment.
