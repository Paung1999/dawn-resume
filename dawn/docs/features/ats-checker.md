# dawn ATS Checker

Status: Implemented (job-match scoring v2)
Feature type: Resume-to-job match check
Related features: [Resume Builder](resume-builder.md), [Resume Checker](resume-checker.md), [Applications](applications-and-cover-letters.md)

## 1. Purpose

The ATS Checker scores how well one resume matches one job description and explains the score. It works with uploaded resumes and Builder resumes. For a general health check without a job, use the [Resume Checker](resume-checker.md).

The score is advice, not a prediction of how any employer's ATS will behave.

## 2. Flow

1. The user opens **Checks** (`/app/check`).
2. They choose a resume from one list, newest first, marked **Made in dawn** or **Uploaded**, or upload a new PDF, DOCX, or TXT file. A preview shows the resume before the check, except on phones.
3. They choose a saved job from **Applications** or paste a new job description, which is saved as a job.
4. **Check the match** starts a background check and opens the report, which updates as the check runs.

The Builder's **Check it against a job** opens this page with the Builder resume already selected. `/app/check?resumeId=…&jobId=…` preselects both.

### 2.1 Uploads

- PDF, DOCX, and TXT are accepted, up to `MAX_UPLOAD_BYTES` (10 MB by default) and `MAX_RESUME_PAGES` (10 by default). Uploads are limited to 10 per user per hour.
- The original file is stored and never changed. Extracted text is stored separately.
- PDFs are read by position on the page, so a sidebar, a two-column layout, or right-aligned dates come out in reading order.
- Uploaded text is treated as data, never as instructions to the AI.

### 2.2 Builder resumes

A check is always tied to an immutable resume version. For a Builder resume, dawn saves a new version labelled "Checked against <job title>" when the draft differs from its latest saved version. Empty drafts are rejected.

## 3. Scoring (v2)

Every check stores its `scoringVersion`, so older reports stay explainable.

### 3.1 Reading the job

- Multi-word phrases such as "machine learning" are matched as one term.
- Synonyms count as the same term, for example "JS" and "JavaScript".
- Terms are weighted by where they appear: required (3), general (2), or preferred (1).
- Benefits and about-us text, duty verbs, and words like "qualification" are ignored.
- The job text is scored as pasted, with its line breaks, so headings like "Requirements" and "Benefits" are recognised.

### 3.2 Sub-scores

| Sub-score | Weight | What it measures |
| --- | ---: | --- |
| Keyword alignment | 35% | Share of the weighted job keywords found in the resume |
| Skills evidence | 20% | Whether the job's skills are shown in work or projects (full credit) or only listed (partial credit) |
| Achievements and clarity | 15% | Experience and project lines that start with an action verb and include a measurable result, without weak openings like "Responsible for" |
| Structure and readability | 15% | Contact details, summary, experience, education, and skills sections (80%), plus a sensible length of 200–1,000 words (20%) |
| Job coverage | 15% | Share of the job's required and general lines that the resume covers at least half of |

No sub-score includes free points.

### 3.3 AI blend

The AI receives the resume text, the job text, and the deterministic signals (matched and missing keywords, required gaps, section checks, and scores). It returns its own score, sub-scores, matched and missing keywords, and recommendations, all schema-validated.

The final overall score and each sub-score are **40% deterministic and 60% AI**. The deterministic result is also saved with the report.

If the AI provider fails with a server-side error (timeout, unreachable, rejected credentials, invalid output), the check still completes, using dawn's rule-based score, sub-scores, keywords, and recommendations alone. The report says so and suggests running the check again later for an AI review. The report metadata records `aiSource: "deterministic-fallback"`, `scoringMode: "deterministic"`, and the provider's error message in `aiFallbackReason`. A client error (such as a quota limit) still fails the check with a safe error code, and it can be retried (up to three attempts). With `AI_PROVIDER=mock` the report is rule-based too (`aiSource: "deterministic"`), with no notice.

## 4. Report

While a check runs, the page shows Dee reading a resume, and the report opens there by itself.

`/app/analyses/:analysisId` shows:

- The match score.
- A one-line result, such as "Four of five requirements are proven. GraphQL is the gap.", with the most important gap and what to do about it. Skills the AI review recognised are left out. Dee, the mascot, holds a resume with a proven line or a gap to match.
- Each requirement of the job as Found, Partly found or Missing, beside the resume text. Choosing one highlights the lines that prove it.
- The five sub-scores with their weights.
- Prioritized advice.
- **Your checks for this job**: a score line for every check of this job (the original resume and its tailored copies), with what changed since the previous one: overall and sub-score changes, newly matched keywords, and how many are still missing.

### 4.1 Proof

`proofJson` is saved when a check runs. It uses the matching rules of the score, not the AI, and never changes the score. The list and the score can therefore disagree, and the report says so.

- Each line of the job post is copied with its importance, because the job can be edited later. Resume lines are saved as character ranges in the checked version's text, which never changes.
- Only skills decide the status: those in dawn's vocabulary, and the ones a line names after "such as", "like" or "e.g.". With a choice ("Go or TypeScript", "tools such as Kafka") one is enough.
- A line that names no skill is `unclear`. The report lists these apart and leaves them out of the found count. When they outnumber the rest, no found count is shown.
- Limits: 40 job lines, 300 characters each, and 5 resume lines per term (work first, and always one skills line).
- Checks made before this have no proof. The report shows their keyword lists and suggests checking again.

### 4.2 Actions

- **Tailor a copy** for a Builder resume, or **Edit in Builder** for an upload.
- **Check again**, which keeps the same job selected.

**Past checks** on `/app/check` lists past reports. The old address `/app/analyses` redirects there.

## 5. Tailoring

`/app/analyses/:analysisId/tailor` makes a separate copy of a checked Builder resume for one job. It is never applied to the original.

1. dawn lists the job's missing keywords, required ones first. It leaves out terms the check already matched and skills the resume already lists.
2. For each keyword the user can:
   - Choose **I have this skill. Add it to my Skills.**, pick a skill group, and edit how it is written.
   - Choose **Reword an experience bullet** to use an AI rewording of one of their bullets.
3. **Create tailored copy** applies only the chosen changes to the checked version and opens the copy in the Builder. Its banner offers **Check against <job>**.

An AI rewording is kept only if it:

- Contains the keyword.
- Adds no numbers, percent signs, or currency signs.
- Names no tool, employer, or other capitalized word that isn't already in the bullet or the keyword.

Without an AI provider, only the Skills option is shown. If the AI fails, keywords still come back with a notice. Tailoring suggestions count as AI usage and are limited to 20 per user per hour.

## 6. States

Checks move through `QUEUED`, `PROCESSING`, `COMPLETED`, `FAILED`, and `CANCELLED`. They run as database-backed jobs with retry, cancel, and recovery of work interrupted by a restart. A failed check keeps a safe error code. Checks count toward the user's daily AI limit (`AI_DAILY_QUOTA`).

## 7. API

| Route | Purpose |
| --- | --- |
| `POST /v1/resume-sources/uploads` | Upload a resume (multipart field `file`) |
| `GET /v1/resume-sources`, `GET /v1/resume-sources/:resumeId/preview` | List uploads and preview one |
| `GET`, `POST /v1/jobs` | List or save job descriptions |
| `POST /v1/analyses` | `{ resumeId, jobDescriptionId, resumeVersionId? }`; returns `202 Accepted` |
| `GET /v1/analyses` | List checks, optionally by `jobDescriptionId` or `resumeId`, with resume name, version, and job title. Leaves out `proofJson` |
| `GET /v1/analyses/:analysisId`, `GET /v1/analyses/:analysisId/status` | Report and progress |
| `POST /v1/analyses/:analysisId/retry`, `POST /v1/analyses/:analysisId/cancel` | Retry a failed check or cancel a queued one |
| `POST /v1/analyses/:analysisId/tailor/suggestions` | Keywords to add, skill groups, AI rewordings, and the checked version's content (nothing is saved) |
| `POST /v1/resumes` with `tailoredFromAnalysisId` | Create the tailored copy |

## 8. Not built yet

- Importing a job description from a URL.
- Showing the uploaded file's parsing problems (such as unreadable symbols) highlighted on the preview.
