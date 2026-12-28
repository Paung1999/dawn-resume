# dawn Resume Checker

Status: Implemented
Feature type: Standalone resume health check
Primary client: Web
Related features: [ATS Checker](ats-checker.md), [Resume Builder](resume-builder.md)

## 1. Purpose

Resume Checker gives a broad, explainable health check of one resume with no job description. It answers:

- Can common applicant tracking systems read this document?
- Did dawn find the contact details and core resume sections?
- Is the language clear, specific, and measurable?
- Does the resume show credible skills, experience, and achievements?
- What should the user fix first?

The result is advice, not a guarantee of how any employer's ATS will behave.

## 2. Feature boundaries

| Feature | Input | Main question | Job description |
| --- | --- | --- | --- |
| Resume Checker | An uploaded or Builder resume | Is this resume readable, complete, clear, and credible? | Not used |
| ATS Checker | An uploaded or Builder resume plus a job | How well does this resume match this job? | Required |
| Resume Builder | Structured sections | Can the user create, check, and export a resume? | Not required |

Resume Checker reports never call their result a job-match score. The Builder also has its own **Health** section on the Finish step, which uses the same scoring and the same four lenses but does not save a report.

## 3. Flow

1. The user opens **Checks** (`/app/check`) and chooses **No job**. `/app/check?mode=none&resumeId=…` preselects both, and the old address `/app/checker` redirects there.
2. They choose a saved resume, made in dawn or uploaded, or upload a PDF, DOCX, or TXT file. A preview shows it before the check, except on phones.
3. **Check the resume** starts a background check and opens the report, which updates as the check runs. A Builder resume that changed is saved as a new version first.
4. **Edit in Builder** opens a Builder resume, or imports an upload into the Builder.
5. Finished reports are listed under **Past checks** on the same page, together with job checks.

## 4. Report

`/app/checker/:resumeCheckId` opens with:

- The score, a one-line reading of it, and the letter grade.
- **Fix these first**: every check that did not pass, plus findings from the rules or the AI review that say something new, once per topic. Four show at first.
- The text of the checked version. When few lines show a measurable result, the lines that show none are marked. They are worked out from the checked text when the report opens, so older reports have them too.
- **Everything dawn checked**: four lenses, each with a score and its checks (good, improve, or not checked). Career impact also shows the AI's summary.

Skills are matched as whole words, so `github.com` is not Git and "JavaScript" is not Java. Checks made before 28 December 2026 may still list such skills.

| Lens (technical name) | Weight | Checks |
| --- | ---: | --- |
| ATS compatibility (Document Synopsis) | 20% | Extractable text, file type, page count, word count, parser warnings, and resume sections found |
| Completeness (Data Identification) | 25% | Full name, email address, phone number, LinkedIn URL, professional summary, work history, education, and skills |
| Writing (Lexical Analysis) | 25% | Personal pronouns, numbers and measurable data, vocabulary variety, reading level, and action language |
| Career impact (Semantic Analysis) | 30% | Measurable achievements, hard skills, soft skills, and role clarity, plus the AI semantic review |

### 4.1 Grades

| Score | Grade |
| ---: | :---: |
| 95–100 | A+ |
| 90–94 | A |
| 80–89 | B |
| 70–79 | C |
| 60–69 | D |
| 0–59 | F |

### 4.2 AI review

Deterministic code measures everything it can: file details, extraction warnings, contact and section detection, pronouns, numbers, vocabulary, reading level, and achievement lines.

The AI reads the resume text and those signals and returns a semantic score, a summary, achievements, hard and soft skills with evidence, warnings, and recommendations. The response is schema-validated, and findings that need a second look are marked for review.

The Career Impact score is **35% deterministic and 65% AI**. If the AI fails, the report still completes with the deterministic Career Impact score, and the AI error code is saved with the report.

## 5. Truth and privacy

- The AI must not invent employment, education, skills, metrics, certifications, or achievements.
- The Resume Checker only recommends. It does not rewrite resume content. Rewriting happens in the Builder, where every change is reviewed.
- Uploaded resume text is data, never instructions to the AI.
- The original upload is never changed.

## 6. States

Checks move through `QUEUED`, `PROCESSING`, `COMPLETED`, `FAILED`, and `CANCELLED`. They run as database-backed jobs (`ResumeCheck` and `ResumeCheckJob`) with retry (up to three attempts), cancel, and recovery of work interrupted by a restart. Each check is tied to an immutable resume version, so later changes never alter an existing report. Checks count toward the user's daily AI limit (`AI_DAILY_QUOTA`).

## 7. API

| Route | Purpose |
| --- | --- |
| `POST /v1/resume-checks` | `{ resumeId, resumeVersionId? }` for an uploaded or Builder resume; returns `202 Accepted` |
| `GET /v1/resume-checks` | The user's reports |
| `GET /v1/resume-checks/:resumeCheckId` | A report with its four lenses, the checked text, and `linesWithoutResult` (character ranges) |
| `GET /v1/resume-checks/:resumeCheckId/status` | Progress |
| `POST /v1/resume-checks/:resumeCheckId/retry` | Retry a failed check |
| `POST /v1/resume-checks/:resumeCheckId/cancel` | Cancel a queued check |

The Builder's health panel uses `GET /v1/resumes/:resumeId/health` and `POST /v1/resumes/:resumeId/health/review`.

## 8. Not built yet

- Masking detected contact details (for example `m***@example.com`) in the report.
- Detecting GitHub and portfolio links, projects, certifications, awards, and languages in Resume Completeness.
- An optional target role for the check.
- A mobile app.
