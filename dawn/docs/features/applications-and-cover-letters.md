# dawn Applications and cover letters

Status: Implemented
Feature type: Job-search tracker with one cover letter per application
Primary client: Web
Related features: [ATS Checker](ats-checker.md), [Resume Builder](resume-builder.md)

## 1. Purpose

Applications turns saved job descriptions into a tracker, so the user can follow each job from first look to offer, remember to follow up, and keep the exact resume and cover letter they sent. Tracking is manual: dawn does not read email or job sites.

## 2. Applications

`/app/jobs` lists every saved job. A job is saved here with **Save a job** (role title, company, and the pasted description), or from the ATS Checker when the user pastes a new description. While there are no jobs, the form is already open beside a sleeping Dee, the mascot.

Each job shows:

- Its stage, changed from a dropdown: **Saved**, **Applied**, **Interview**, **Offer**, **Rejected**, or **Withdrawn**. Rejected and Withdrawn count as closed.
- The applied date and how long it has been in its current stage.
- The resume sent.
- A follow-up badge when the follow-up date is today or overdue.
- Its best finished match score.
- **Write cover letter** (or **Edit cover letter**) and **Check a resume against this job**, which opens the ATS Checker with the job selected.

Filter chips with counts cover each stage, closed applications, and follow-ups due. The filter is kept in the address (`?stage=`, for example `?stage=followups`), and the Overview's Applications card links into it.

### 2.1 Details

**Details** on a job lets the user record:

- **Resume sent**. For a Builder resume, dawn saves a "Sent to <job>" version so the exact text sent is kept even after later edits.
- The applied and follow-up dates.
- Notes, up to 5,000 characters.

It also shows the stage timeline. Every stage change is recorded as an `ApplicationEvent`. Moving a job to **Applied** fills in today's date (on the user's device) unless one is given, and asks which resume was sent.

Impossible dates and unknown stages are rejected. Removing a job asks first, then archives it so it no longer appears.

## 3. Cover letters

Each application can have one cover letter, at `/app/jobs/:jobId/cover-letter`.

1. The user picks the resume the letter is **Based on**. dawn preselects the resume the saved letter used, then the resume sent for the application, then the newest Builder resume. Uploaded resumes can be used too; dawn reads them with the import parser in memory.
2. **Draft with dawn** creates a starting letter:
   - **Without an AI provider**, or when the AI fails or leaves too little after checking, dawn uses its template. It names the job, describes the most recent role using up to two of its bullets that start with an action, and lists up to five job keywords the resume already has, written as the resume writes them. Anything the resume lacks is skipped.
   - **With an AI provider**, the AI drafts paragraphs that are checked sentence by sentence. Every number must be in the resume, and every capitalized name must be in the resume or be the job's own title or company. Names that only the job description mentions are not allowed, since they would be false claims. The page says how many sentences were removed.
3. The user edits the whole letter in one text box ("Blank lines separate paragraphs"). A live preview uses the chosen resume's name, contact line, font, and accent color, so the letter matches the resume.
4. **Save**, **Copy text**, **Download PDF** (saves first), or **Delete letter**. If the browser blocks clipboard access, dawn selects the text and tries the older copy command, or asks the user to press Ctrl+C.

Replacing unsaved text with a new draft asks first, and closing the tab with unsaved changes warns. A draft shows where it came from: **Drafted with AI from your resume** or **Started from dawn's template**.

PDFs use the same headless Chromium renderer as resumes. The API opens `/print/cover-letter/:jobId` with a two-minute cover-letter token, and the print page removes the token from its address.

Drafts count as AI usage and are limited to 20 per user per hour.

## 4. Data

- `JobDescription` holds the job text plus `applicationStatus`, `statusChangedAt`, `appliedAt`, `followUpAt`, `applicationNotes`, and the resume and version sent.
- `ApplicationEvent` records each stage change for the timeline.
- `CoverLetter` belongs to one job and keeps the resume it was based on (cleared if that resume is deleted). Deleting the account removes every letter.

## 5. API

| Route | Purpose |
| --- | --- |
| `GET /v1/jobs` | Saved jobs with application details, the resume and version sent, the best finished check, and the cover letter id |
| `POST /v1/jobs` | Save a job |
| `GET /v1/jobs/:jobId` | A job with its stage timeline |
| `PATCH /v1/jobs/:jobId`, `DELETE /v1/jobs/:jobId` | Edit or archive a job |
| `PATCH /v1/jobs/:jobId/application` | Stage, applied and follow-up dates, notes, and the resume sent |
| `GET /v1/cover-letters/:jobId` | The saved letter, the job, and a suggested resume |
| `GET /v1/cover-letters/:jobId/sender` | Name, contact line, font, and accent for the preview |
| `POST /v1/cover-letters/:jobId/draft` | An unsaved AI or template draft |
| `PUT /v1/cover-letters/:jobId` | Save the letter (up to 8,000 characters) |
| `DELETE /v1/cover-letters/:jobId` | Delete the letter |
| `POST /v1/cover-letters/:jobId/export/pdf` | Download the PDF |
| `GET /v1/cover-letters/:jobId/print-data` | Letter data for the print page; needs a cover-letter print token |

## 6. Not built yet

- "Paste an email" to suggest a stage change.
- Importing a job posting from a URL.
- Reminders outside the app (email or notifications) for follow-ups.
