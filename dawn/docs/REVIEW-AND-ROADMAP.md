# dawn — App Review and Future Feature Roadmap

Reviewed: 2026-11-25, on branch `review-fixes` (latest commit `b6deb0e`, dark mode).

---

## 1. Overall verdict

dawn is a **well-built, unusually disciplined MVP**. It has three clearly separated products (ATS Checker,
Resume Checker, Resume Builder), and they share one well-designed backend. The engineering quality
(security, async job handling, tests) is ahead of most projects at this stage.

The biggest opportunities now are not polish. They are **closing the loop for the job seeker**:
going from "here is your score" to "here is your improved resume, and here is proof it improved".

---

## 2. What is working well

| Area | Why it stands out |
| --- | --- |
| **Clear product boundaries** | ATS Checker, Resume Checker, and Builder are kept separate in the spec, the routes, and the data model (`BUILDER` vs `IMPORTED` resumes). The original upload is never silently changed. |
| **Truth-first AI** | AI skill, summary, and experience suggestions need explicit user acceptance. This builds trust and avoids made-up resume facts. |
| **Security hardening** | HttpOnly refresh cookies, atomic token rotation, CSRF protection, rate limits on auth, uploads, spellcheck, and health checks, DOCX decompression limits, and a bounded AI spend. |
| **Reliable background work** | Analyses and resume checks run as queued jobs with retry, cancel, startup recovery, and atomic retries. Each case has its own test. |
| **Test coverage on the API** | About 20 Vitest suites, plus Playwright visual snapshots for every PDF template (empty, dense, and multi-page). |
| **Builder experience** | Guided stages, live paper preview, designed templates, many fonts, spellcheck, health review, versions, and skipping saves when nothing changed. |
| **Theming and accessibility** | Theme tokens, System/Light/Dark mode, focus handling in dialogs, page titles, and an accessibility audit pass. |
| **Swappable AI provider** | A deterministic mock provider for local work and an OpenAI-compatible provider for real use. |

---

## 3. Weak spots worth fixing first

These are smaller than new features but will make the existing product feel more complete.

### 3.1 Job-match scoring is shallow
`api/src/services/analysis/scoring.ts`:

- Keywords are single words only, so `"project management"` or `"machine learning"` are split apart and lose meaning.
- No synonyms or variants (`JS` / `JavaScript`, `CPA` / `Certified Public Accountant`).
- `skillsEvidence` and `jobCoverage` both reuse `keywordScore`, and `achievementsClarity` is fixed at `60`.
  Three of five sub-scores are not truly independent.
- The overall score always includes `60 * 0.2 = 12` free points.
- Every word in the job description counts the same. "Required" skills should count more than "nice to have".

**Suggestion:** extract phrases (2–3 word n-grams), add a small synonym map, weight required vs. preferred
terms, and compute achievements clarity from real signals (numbers, %, $, action verbs in bullets).
Bump `scoringVersion` to `v2` so old reports remain explainable.

### 3.2 Spec items not built yet
| Spec promise | Current state |
| --- | --- |
| "Import to Builder" from an uploaded resume (spec 3.4.1) | Not implemented. Uploaded resumes cannot become editable builder resumes. |
| DOCX export from Builder | Only PDF (server) and TXT (client) exist. |
| Account deletion, password reset, email verification | Not implemented. |
| Onboarding preferences (target role, level, industry) | The `UserPreference` table exists, but there is no UI for it. |
| Compare versions / rerun after edits (spec 3.5 step 6) | Not implemented. |

### 3.3 Code health
- `web/src/pages/resume-builder.tsx` is about 820 lines. The Finalize panels were extracted well; the
  stage forms could follow the same pattern.
- The web app has **no automated tests**. Even a few component tests (Vitest + Testing Library) around the
  builder stages and auth flow would protect the recent refactors.
- Status pages poll with `refetchInterval`. That is fine for now, but Server-Sent Events would feel faster.

### 3.4 Settings page is thin
It has only theme, name/email, and sign out. Users will expect: change name, change password, delete account,
export my data, and default template/font choices.

---

## 4. New feature ideas

Ranked by **impact for the job seeker** against **effort**, building on what already exists.

### Tier 1 — High impact, builds directly on existing code

#### 4.1 Tailor Resume to a Job ("one-click tailoring")
**What:** From an analysis report, press "Tailor my resume". dawn copies the builder resume into a new
version, then shows each missing keyword with a suggested place to add it (a skill, a summary line, or a
bullet). It only suggests keywords the user can honestly claim. Each suggestion is accept/reject, as today.

**Why:** This turns the ATS score into action, which is the main thing users want.

**Builds on:** analyses, `ResumeVersion`, the existing AI suggestion and review pattern.

#### 4.2 Import Uploaded Resume into Builder
**What:** On an uploaded resume, an "Edit in Builder" button parses the extracted text into heading,
education, experience, and skills. A review screen lets the user fix the parsed fields, and then a new
`BUILDER` resume is created. The original file stays unchanged.

**Why:** Most users already have a resume. Today they must retype it.

**Builds on:** `resumeFile/extractor.ts`, the Resume Checker's data identification, and the builder schema.

#### 4.3 Score Progress and Version Compare
**What:** For a resume + job pair, show a line chart of scores across versions and a side-by-side diff:
"v3 → v4: +12 points, added 'SQL', 'reconciliation'; fixed 2 weak bullets."

**Why:** Visible progress motivates users and proves the product works.

**Builds on:** the `[resumeId, jobDescriptionId, createdAt]` index already on `Analysis`.

#### 4.4 Bullet Point Coach
**What:** In the Experience stage, each bullet gets a small live rating (has an action verb? a number?
too long? passive voice?) and an optional "Strengthen" AI rewrite that keeps the same facts.

**Why:** Weak bullets are the most common resume problem, and the health review already has the checks.

**Builds on:** `resumeBuilder/health.ts` and `ai/experience-suggestions`.

### Tier 2 — Strong value, medium effort

#### 4.5 Cover Letter Builder
Generate a short cover letter from a builder resume plus a saved job description. Use the same
accept/edit flow and matching templates and fonts so the letter and resume look like a set. Export as PDF.

#### 4.6 Job Application Tracker
Add a status to saved jobs (Saved → Applied → Interview → Offer / Rejected), the applied date, the
resume version that was sent, notes, and a follow-up reminder date. A small board view on the overview page.
This makes dawn a daily habit instead of a one-time tool.

#### 4.7 DOCX Export
Many recruiters and job portals ask for Word files. Generate DOCX from the same structured content
(for example with the `docx` npm package), using an ATS-safe single-column layout.

#### 4.8 Job Description Import from URL
Paste a job posting link; dawn fetches the page, extracts the title, company, and description, and saves it.
Include clear errors for sites that block fetching, and always allow paste as a fallback.

#### 4.9 Interview Prep from the Job
From a saved job and resume, generate likely interview questions, with STAR-format answer outlines drawn
from the user's real experience bullets.

### Tier 3 — Bigger bets

| Idea | Notes |
| --- | --- |
| **Mobile companion app** | Already in the spec: quick scan, score history, light edits. The API is ready for it. |
| **Shareable resume link** | A public, read-only web resume with view counts and a PDF download. Needs careful privacy controls. |
| **Multi-language resumes** | Locale already exists in `UserPreference`. Spellcheck and AI prompts would need per-language support. |
| **LinkedIn profile check** | Paste the profile text and check it is consistent with the resume (titles, dates, skills). |
| **Career coach / admin view** | The `ADMIN` role exists. A coach could review a student's resume with comments. Useful for schools and bootcamps. |
| **Billing and usage plans** | Only if dawn becomes a paid product. The AI spend limits are already in place to support it. |

---

## 5. Suggested order

| Step | Work | Reason |
| --- | --- | --- |
| 1 | ✅ Done: Scoring v2 (section 3.1) | Every report depends on it, and better scores make every later feature more credible. |
| 2 | ✅ Done: Import to Builder (4.2) | Removes the biggest onboarding friction. |
| 3 | ✅ Done: Tailor Resume to a Job (4.1) + Version Compare (4.3) | Closes the "score → improve → re-score" loop. |
| 4 | ✅ Done: Settings: account delete, password change, preferences (3.4) | Expected basics and a privacy requirement. |
| 5 | ✅ Done: Application Tracker (4.6) + Cover Letter (4.5). Later follow-up: "Paste an email" to suggest stage changes | Turns dawn into a full job-search workspace. |
| 6 | ✅ Done: Web tests + split `resume-builder.tsx` (3.3). Later follow-up: end-to-end browser tests | Do alongside steps 1–5 to keep quality high as the app grows. |

---

## 6. One-line summary

**dawn already does the hard engineering well. The next step is to connect the checkers to the builder,
so every score becomes a concrete, honest edit and users can see their resume improve over time.**
