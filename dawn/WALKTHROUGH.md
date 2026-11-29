# dawn project walkthrough

This file describes the product as it is implemented now and gives a short path through it.

## Run locally

Run the API and the web app in two terminals and keep both open while using dawn.

```powershell
cd api
docker compose up -d db
npm run dev
```

```powershell
cd web
npm run dev
```

- Web: <http://localhost:5173>
- API: <http://localhost:4000>
- API health endpoint: <http://localhost:4000/health>

On a fresh database, apply migrations with `npx prisma migrate deploy` and create the demo user with `npm run prisma:seed` (both from `api`). More setup detail is in [README.md](README.md) and [api/README.md](api/README.md).

## Walkthrough

1. Open the landing page at `/`. It introduces dawn's resume builder, job matching, ATS-aware scoring, and truth-first recommendations.
2. Register or sign in at `/register` or `/login`. Every `/app` route needs a signed-in user.
3. Start at `/app`, the **Overview**. It shows your resumes and an Applications card with follow-ups that are due. The navigation links to Overview, Applications, ATS Checker, Resume Checker, Resume Builder, Analysis history, and Settings.
4. In **Resume Builder**, pick a template and accent color, then work through seven steps: Heading, Education, Experience, Skills, Additional sections, Summary, and Finalize. Changes save automatically, and a live paper preview follows your edits.
   - **AI suggestions** are available for skills, the summary, and experience bullets. Nothing is added until you choose it. Bullet suggestions describe work that is common for the job title and use details from the rest of your resume, so confirm each one is true for you before adding it. Suggestions use your career preferences from Settings when your resume doesn't say.
   - **Finalize** has the template gallery, colors, fonts, spacing, margins, section order, a page-break guide, spellcheck, and a resume health review. From there you can **Download text**, **Print / save PDF**, **Save version**, or **Check against a job**.
   - To start from a resume you already have, use **Already have a resume?** on the template page, or **Edit in Builder** on an uploaded resume in the ATS Checker or Resume Checker. dawn reads the file into Builder sections and shows them next to the original text. Untick anything you don't want, then create the resume. With a real AI provider the AI also sorts the text, but only values written in the file are kept. The upload itself is never changed.
5. In **Applications**, save a job description. In **ATS Checker**, choose an uploaded or Builder resume (or upload one) and a saved job (or paste a new one) to start a job-specific check. dawn saves a version of a Builder resume as it is checked, so the report always matches the text that was scored.
   - On the report for a Builder resume, **Tailor a copy for this job** lists the job's missing keywords, required ones first. Confirm the skills you really have, or use an AI rewording of one of your bullets. A rewording is offered only if it adds no numbers or names that aren't already in the bullet. dawn creates a separate copy for that job; the original resume is not changed. For an uploaded resume the report offers **Edit in Builder to tailor** instead.
   - Check the copy with **Check against <job>** from the Builder banner. The report's **Your checks for this job** card charts every check against that job and shows what changed since the previous one.
   - Track each job on **Applications**: change its stage from the dropdown, open **Details** to record the resume you sent (dawn keeps that exact version), the applied and follow-up dates, and notes, and see the stage timeline. Follow-ups that are due show a badge, have their own filter, and appear on the Overview. Tracking is manual; dawn does not read your email.
   - From an application, **Write cover letter** drafts a short letter from your resume. Without an AI provider dawn starts from a template that uses only your real role, results, and the job keywords your resume already has; with one, every sentence is checked and anything not in your resume is removed. Edit it in one text box beside a live preview in your resume's font and color, then **Copy text** or **Download PDF**.
6. In **Resume Checker**, upload or select an uploaded PDF, DOCX, or TXT resume and run a health check without a job description. The report gives a letter grade, a score out of 100, and four lenses: ATS Compatibility, Resume Completeness, Writing Quality, and Career Impact, with the fixes to make first. Builder resumes get the same four lenses in the Builder's **Resume health** panel.
7. Open **Analysis history** to revisit job-match reports. Each report explains its score with keyword matches, missing keywords (required ones marked), sub-scores, and recommendations.
8. Use **Settings** to choose a light, dark, or system theme, change your name, set career preferences (target role, experience level, industry), change your password, or sign out. Changing your password signs out your other devices. **Delete account** asks for your password and the word DELETE, then permanently removes the account, every resume and version, uploaded files, saved jobs, cover letters, and check reports.

## Implemented areas

| Area | Current behavior |
| --- | --- |
| Authentication | Registration, login, refresh with HttpOnly cookies, CSRF protection, current-user lookup, and protected app routes |
| Account | Profile name, career preferences, password change that signs out other sessions, and permanent account deletion including uploaded files |
| Resume Builder | Seven guided steps, autosave, twelve gallery templates (five can show a profile photo), design settings, spellcheck, health review, saved versions, text and PDF export |
| Builder AI | Skill suggestions, up to three summary drafts, and experience bullet suggestions, all reviewed by the user and checked on the server |
| Resume uploads | PDF, DOCX, and TXT upload and text extraction. PDFs are read in page order, so sidebars and right-aligned dates stay with their section |
| Import to Builder | Rule-based reading of an upload into Builder sections, optional grounded AI structuring, and a review page before a new Builder resume is created |
| Job matching | Saved job descriptions and background resume-to-job checks for uploaded and Builder resumes, scored with job-match scoring v2 |
| Tailoring | Tailored copies of a Builder resume for one job, with confirmed skills and grounded AI bullet rewording, plus score progress across checks for the same job |
| Application tracking | A stage for every saved job (Saved, Applied, Interview, Offer, Rejected, Withdrawn), applied and follow-up dates, notes, the exact resume version sent, a stage timeline, and an Overview summary |
| Cover letters | One letter per application: a fact-only template or grounded AI draft, a live preview, copy text, and PDF export in the resume's style |
| Resume Checker | Background health checks of uploaded resumes, reports, retry, and cancel |
| AI | A deterministic mock provider for local work and an optional OpenAI-compatible provider, with a daily per-user limit and rule-based fallbacks |
| API | Express + TypeScript, Prisma/PostgreSQL, JWT auth, Zod validation |
| Web | React 19 + TypeScript, Vite, React Router, and TanStack Query |

## Main routes

| Route | Purpose |
| --- | --- |
| `/` | Product landing page |
| `/login`, `/register` | Authentication |
| `/app` | Overview |
| `/app/resumes/new` | Pick a template and start a resume, or import one |
| `/app/resumes/import/:sourceResumeId` | Review an uploaded resume before importing it into the Builder |
| `/app/resumes/:resumeId/build/:stage` | Guided resume editor (`heading`, `education`, `experience`, `skills`, `additional`, `summary`, `finalize`) |
| `/app/jobs` | Applications: saved jobs and their stages (`?stage=` filters, e.g. `followups`) |
| `/app/jobs/:jobId/cover-letter` | Write, preview, copy, and download the cover letter for an application |
| `/app/check` | ATS Checker: start a job-specific check |
| `/app/analyses` and `/app/analyses/:analysisId` | Analysis history and report |
| `/app/analyses/:analysisId/tailor` | Make a tailored copy of a checked Builder resume |
| `/app/checker` and `/app/checker/:resumeCheckId` | Resume Checker and its report |
| `/app/settings` | Settings |
| `/print/resume/:resumeId`, `/print/cover-letter/:jobId` | Pages the API renders in headless Chromium to make PDFs (token-protected) |

## API notes

Every endpoint is listed in [api/README.md](api/README.md). The endpoint groups are `/v1/auth`, `/v1/resumes`, `/v1/resume-sources`, `/v1/jobs`, `/v1/analyses`, `/v1/resume-checks`, and `/v1/cover-letters`. Creating an analysis or a resume check returns `202 Accepted`, and the client polls until it finishes. Local AI defaults to the deterministic mock provider. PostgreSQL must be running with migrations applied.

## Project map

- `web/src/pages/` — page-level product flows
- `web/src/components/` — the app shell, Builder stages, previews, templates, and shared UI
- `web/src/lib/` — API client, auth state, types, registries, and tested helpers
- `api/src/modules/` — auth and account, resume builder, uploads, import, jobs and applications, analyses, tailoring, resume checks, cover letters, and AI usage limits
- `api/src/services/` — AI providers, file extraction (including PDF page layout), storage, job-match and resume-health scoring
- `api/prisma/` — database schema, migrations, and seed data
- `docs/features/` — feature notes for the Builder, ATS Checker, Resume Checker, Applications, and templates
