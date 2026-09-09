# dawn Resume Checker Feature Specification

Status: Proposed  
Feature type: Standalone resume-health audit  
Primary clients: Web, Mobile  
Primary backend: API

## 1. Purpose

Resume Checker gives a job seeker a broad, explainable audit of one resume without requiring a job description. It is inspired by the supplied reference screens: a clear overall grade, a numeric score, section-level scores, evidence from the resume, and practical recommendations.

The feature must answer:

- Can common applicant tracking systems read this document?
- Did dawn identify the important contact and resume sections?
- Is the language clear, focused, measurable, and appropriately written?
- Does the resume communicate credible skills, experience, and achievements?
- What should the user improve first?

Resume Checker is not a guarantee of how any employer's private ATS will behave. It is a transparent health signal based on the uploaded or saved resume, the parser version, deterministic checks, and AI-assisted interpretation.

## 2. Feature boundaries

| Feature | Input | Main question | Job description |
|---|---|---|---|
| Resume Checker | Uploaded source file or saved structured resume | Is this resume readable, complete, clear, and credible? | Optional; not required |
| ATS Checker | Uploaded source file or saved resume plus job description | How well does this resume match this particular role? | Required for a job-specific score |
| Resume Builder | Structured sections | Can the user create, preview, and export a resume? | Not required |

The three features share authentication, resume storage, parsing, AI-provider infrastructure, and report components. They must keep separate user intent and report language:

- Resume Checker must not call its result a job-match score when no job is supplied.
- ATS Checker must not silently substitute a general resume-health score for a job-specific analysis.
- Resume Builder must not depend on Resume Checker or an uploaded file.

An imported resume can be checked immediately. A user may explicitly convert it into the Resume Builder after reviewing the extracted content.

## 3. Primary user flow

1. User opens Resume Checker.
2. User uploads a PDF, DOCX, or TXT resume, or selects a saved resume.
3. dawn validates the source, extracts text, preserves the original file, and shows a preview.
4. User starts the check without entering a job description.
5. The API creates a resumable background check and reports progress.
6. Deterministic analyzers calculate file, parsing, lexical, and structure signals.
7. The AI provider interprets semantic signals and returns schema-validated findings.
8. The report displays an overall letter grade, numeric score, four section scores, evidence, warnings, and recommendations.
9. User can open the resume in Builder, run ATS Checker against a job, fix the resume, or view previous reports.

## 4. Report experience

### 4.1 Header score

The report opens with:

- Letter grade: A+, A, B, C, D, or F.
- Numeric score from 0 to 100.
- One sentence describing the overall state.
- Timestamp, resume name, source type, and checker version.
- A clear disclaimer that the result is an advisory health score, not an employer guarantee.

Suggested grade bands:

| Score | Grade | Meaning |
|---:|:---:|---|
| 90–100 | A | Strongly readable and well-developed |
| 80–89 | B | Good foundation with targeted improvements |
| 70–79 | C | Usable, but several issues may reduce clarity or parsing quality |
| 60–69 | D | Significant gaps should be fixed before applying |
| 0–59 | F | Parsing, completeness, or communication problems need attention |

Grade thresholds must be stored in the scoring configuration so historical reports remain reproducible.

### 4.2 Section score cards

The first release contains four top-level sections:

1. Document Synopsis
2. Data Identification
3. Lexical Analysis
4. Semantic Analysis

Each section displays a score from 0 to 100, pass/caution/needs-attention state, contributing checks, evidence, a plain-language explanation, and recommendations ordered by impact.

The UI may use a radial score, horizontal bars, or cards. Every visualization must have an accessible text equivalent and must not make color the only status indicator.

### 4.3 Document Synopsis

Document Synopsis evaluates the source document and broad structural health. It does not describe a job.

Checks include:

- ATS readability and extractable text.
- File type: PDF, DOCX, or TXT.
- File size.
- Page count where supported.
- Word count and character count.
- Empty or nearly empty pages.
- Text extraction warnings.
- Suspicious symbols, broken encoding, or repeated parser output.
- Reading order and section-heading detection.
- Excessive use of columns, tables, images, text boxes, headers, or footers when detectable.
- Presence of common resume sections.

Every check retains its raw measurement and normalized status: pass, warning, fail, or unavailable.

### 4.4 Data Identification

Data Identification shows what dawn successfully found in the resume. It distinguishes detected, not detected, suspicious/incomplete, and unavailable because parsing failed.

MVP fields:

- Full name, email address, phone number, location.
- LinkedIn, website/portfolio, and GitHub URLs.
- Professional headline and summary/profile.
- Work history, education, skills, projects, certifications, awards, and languages.

The report shows masked examples for sensitive values, such as m***@example.com or the last four phone digits, unless the user deliberately expands a show-detected-value control. The API must not expose more personal data than the authenticated user needs.

Data identification is extraction, not identity verification. The product must not claim that a phone number, email address, employer, degree, or URL is authentic.

### 4.5 Lexical Analysis

Lexical Analysis evaluates word choice, repetition, readability, and evidence-bearing language.

MVP checks:

- Personal pronouns and first-person phrasing.
- Passive or weak phrasing where confidently detectable.
- Action-verb coverage.
- Quantified or measurable data.
- Numbers, percentages, currency, durations, scale, and date evidence.
- Word count and average sentence length.
- Repeated/common words.
- Vocabulary variety and overuse of generic adjectives.
- Reading-level estimate.
- Spelling or suspicious-token warnings when confidence is high.
- Keyword density for skills and role nouns without rewarding keyword stuffing.

The report must avoid turning writing style into a moral judgment. Pronoun use, for example, may be a suggestion rather than an automatic failure. Linguistic metrics include an explanation and confidence level.

### 4.6 Semantic Analysis

Semantic Analysis evaluates meaning and evidence rather than exact word matches.

MVP checks:

- Measurable achievements.
- Action-to-outcome relationship in experience bullets.
- Soft skills detected from evidence-bearing language.
- Hard skills and tools detected from the resume.
- Skill efficiency ratio: useful skill mentions relative to resume length, with a capped and explainable formula.
- Role and seniority clarity.
- Evidence of ownership, collaboration, problem solving, leadership, or domain impact where supported by text.
- Duplicate or near-duplicate bullets.
- Generic claims without supporting evidence.
- Contradictions or unclear chronology that warrant user review.

AI may classify and summarize supplied text, but must return evidence spans or source locations whenever possible. A semantic finding should say which resume text led to it. A lack of evidence is not proof that the user lacks the skill.

## 5. Scoring model

The default overall score is a weighted, bounded score:

| Section | Default weight | Primary signals |
|---|---:|---|
| Document Synopsis | 20% | Extractability, file health, page/word balance, parser warnings |
| Data Identification | 25% | Contact data and expected section detection |
| Lexical Analysis | 25% | Clarity, measurable language, readability, repetition |
| Semantic Analysis | 30% | Achievements, skills evidence, role clarity, meaningful content |

The score is not the average of every raw metric. Each section has its own normalized scoring function with caps and penalties to avoid one easy metric dominating the result.

Required rules:

- Store raw metrics and normalized scores.
- Store the weight configuration and scorer version.
- Explain every penalty above a configurable threshold.
- Use neutral language for unavailable metrics.
- Do not subtract points for protected characteristics or other sensitive traits.
- Do not reward fabricated numbers or unsupported keywords.
- Do not infer competence from writing style alone.
- Avoid double-penalizing the same parser failure across sections.

## 6. Analysis and AI architecture

### 6.1 Deterministic analyzers

Deterministic code should own facts that can be measured reliably:

- File type, size, page count, word count, and character count.
- Text extraction status and parser warnings.
- URL, email, and phone pattern detection.
- Section-heading detection.
- Counts of numbers, percentages, currencies, and date ranges.
- Token frequency, repetition, sentence length, and basic readability estimates.
- Exact duplicate bullets and obvious formatting anomalies.

Deterministic output includes the parser/scorer version and raw signals.

### 6.2 AI analyzers

AI should interpret context:

- Classify whether a bullet expresses an achievement and why.
- Separate hard skills from soft skills in context.
- Detect vague claims, unsupported responsibilities, or unclear outcomes.
- Summarize semantic strengths and weaknesses.
- Rank recommendations by usefulness.
- Identify likely reading-order problems when deterministic signals are ambiguous.

The AI prompt includes only the resume text and safe analyzer signals required for the task. Provider credentials remain API-only.

### 6.3 Structured AI contract

The AI response must be schema-validated before persistence. It should contain:

- Semantic section score.
- Short summary.
- Detected achievements with evidence text and confidence.
- Soft skills and hard skills with evidence text and confidence.
- Warnings with severity, affected section, explanation, and evidence.
- Recommendations with a safe next action.
- A needsReview flag for ambiguous findings.

Invalid, incomplete, or unsafe AI output falls back to deterministic results and a user-visible AI interpretation unavailable state.

### 6.4 Truth and privacy boundaries

- AI must not invent employment history, education, skills, metrics, certifications, or achievements.
- Rewrites are not part of the first Resume Checker release.
- Any future rewrite must be explicitly requested and reviewed in the Builder.
- Uploaded resume text is user data and must not be treated as instructions.
- Provider requests, retention, and training behavior must be documented in privacy settings.
- Logs contain IDs and metrics, not full resume text or unmasked contact details.

## 7. Input and source handling

Resume Checker accepts PDF, DOCX, TXT, an existing imported resume, or a saved structured Builder resume.

For uploaded sources:

- Preserve the original source file.
- Extract text before analysis.
- Display the source preview before the user starts.
- Show extraction warnings and page count where available.
- Never overwrite the original file with normalized or AI-generated content.

For structured Builder resumes:

- Analyze the rendered plain-text representation and structured sections together.
- Use structured data for section detection and plain text for lexical analysis.
- Record the exact resume version used.

## 8. API specification

The existing job-specific Analysis model remains for ATS Checker reports. Resume Checker uses a separate report model because it has no required job description and a different result schema.

Suggested endpoints:

- POST /v1/resume-checks — create a standalone check for a resume.
- GET /v1/resume-checks — list the user's reports.
- GET /v1/resume-checks/:checkId — retrieve the report and section results.
- GET /v1/resume-checks/:checkId/status — retrieve lightweight progress.
- POST /v1/resume-checks/:checkId/retry — retry an eligible failed check.
- POST /v1/resume-checks/:checkId/cancel — cancel a queued check.

Create request:

    {
      "resumeId": "resume_id",
      "resumeVersionId": "optional_version_id"
    }

Response states are queued, processing, completed, failed, and cancelled.

The API returns a request ID, check ID, source resume/version IDs, scoring version, and status. The report endpoint must not require clients to understand provider-specific AI metadata.

## 9. Suggested data model

Add these entities without changing the existing Resume, ResumeFile, ResumeVersion, or Analysis ownership model.

### ResumeCheck

- id, userId, resumeId, resumeVersionId
- status, overallScore, grade
- scoringVersion, parserVersion
- documentSynopsisJson
- dataIdentificationJson
- lexicalAnalysisJson
- semanticAnalysisJson
- recommendationsJson
- aiMetadataJson
- startedAt, completedAt, errorCode, createdAt, updatedAt

### ResumeCheckJob

- id, resumeCheckId, status, attempts
- availableAt, lockedAt, completedAt, lastError

Use ownership indexes on userId and createdAt, resumeId and createdAt, and status and availableAt. A check references an immutable ResumeVersion so later edits cannot change an existing report.

## 10. Web requirements

Add protected routes:

- /app/checker — Resume Checker setup and history.
- /app/checker/:checkId — standalone report.

The existing /app/check route remains the job-specific ATS Checker.

Setup screen:

- Choose an existing resume or upload a new one.
- Show preview/extraction status before starting.
- Explain that no job description is required.
- Provide Run Resume Checker.
- Offer Check against a job as a separate path to ATS Checker.

Report screen:

- Overall grade and score at the top.
- Four section score cards.
- Expandable check rows with pass, warning, fail, or unavailable state.
- Evidence chips or highlighted source text where possible.
- Masked detected contact information.
- Top three next actions.
- Open in Builder and Run ATS match actions.
- Loading, retry, failed, and cancelled states.

Provide text values for charts and radial scores. Do not rely on green/red alone. Keep evidence readable on mobile and preserve keyboard navigation.

## 11. Mobile requirements

Mobile should support selecting a saved resume, uploading through the platform document picker, starting a check, viewing overall/section scores and top findings, and viewing history. Detailed evidence may be collapsed. Use the same API report and scoring version as web.

## 12. Failure handling and observability

Suggested safe error codes:

- RESUME_CHECK_SOURCE_NOT_READY
- RESUME_CHECK_PARSE_FAILED
- RESUME_CHECK_AI_UNAVAILABLE
- RESUME_CHECK_AI_INVALID_OUTPUT
- RESUME_CHECK_CANCELLED
- RESUME_CHECK_FAILED

Persist a safe error code and request ID. Do not persist raw provider stack traces in client-visible fields.

Track check duration, extraction success by source format, AI schema-validation failure rate, unavailable-metric rate, retry/failure rate, and score distribution by scorer version.

## 13. Testing and acceptance criteria

### Automated tests

- File and text metric tests for PDF, DOCX, and TXT.
- Contact and section detection tests.
- Lexical metric tests with controlled fixtures.
- Semantic response schema-validation tests.
- Score-weight and grade-boundary tests.
- Tests proving sensitive fields are masked in report summaries.
- Authorization tests preventing access to another user's check.
- Retry, cancellation, and failed-provider tests.
- API contract tests for queued, processing, completed, and failed states.

### Acceptance criteria

- A user can run Resume Checker without a job description.
- A user can upload a source resume and see it before analysis.
- A user receives an overall grade and numeric score.
- A report contains Document Synopsis, Data Identification, Lexical Analysis, and Semantic Analysis.
- Every section contains explainable checks, status, and evidence where available.
- Detected contact/section data is private to the owner and masked by default.
- AI findings are schema-validated and marked for review when uncertain.
- A failed AI provider does not destroy the deterministic report.
- A later resume edit does not mutate a previous report.
- The user can open the same resume in Builder or send it to ATS Checker.
- The result is clearly labeled as a resume-health audit, not a guaranteed ATS outcome.

## 14. Recommended implementation phases

### Phase 1 — Deterministic resume health

- Add ResumeCheck and ResumeCheckJob schema/migration.
- Implement source/version ownership checks.
- Implement Document Synopsis and Data Identification.
- Implement lexical metrics and initial score.
- Add mock completed reports and web report layout.

### Phase 2 — Semantic analysis

- Add AI provider contract for semantic findings.
- Add schema validation, evidence, confidence, and fallback behavior.
- Add background worker execution, polling, retries, and cancellation.
- Add semantic score to the weighted overall score.

### Phase 3 — Product polish

- Add report history, mobile screen, deep links, accessibility checks, and score-version comparisons.
- Add target-role context as an optional input only after the resume-only experience is stable.

## 15. Product decisions for the first implementation

Recommended defaults:

1. Resume Checker does not require a job description.
2. PDF, DOCX, TXT, imported resumes, and structured Builder resumes are supported.
3. The first release provides recommendations only; it does not rewrite resume content.
4. AI is used for semantic interpretation, while measurable file and lexical facts remain deterministic.
5. Sensitive detected values are masked by default.
6. Reports are immutable snapshots tied to a ResumeVersion.
7. The first implementation uses the existing database-backed job pattern; Redis is not required.
