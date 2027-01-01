# dawn Resume Builder

Status: Implemented
Feature type: Guided structured resume editor
Primary client: Web
Related features: [ATS Checker](ats-checker.md), [Resume Checker](resume-checker.md), [templates](resume-template-walkthrough.md)

## 1. Product goal

Resume Builder helps a job seeker turn their own facts into a clear, professional, ATS-readable resume. It is a guided writing product with a visible document, not a long database form.

The Builder keeps three things separate:

1. **Resume facts**: information the user writes or explicitly accepts.
2. **Presentation**: template, typography, color, spacing, margins, and section order.
3. **Assistance**: completion prompts, validation, health review, and AI suggestions.

Changing presentation or opening a suggestion never changes resume facts. AI output is a suggestion until the user adds it.

The Builder does not depend on uploaded files. An upload can become a starting point through **Import to Builder** (section 6), but the upload itself is never changed.

## 2. Starting a resume

New resumes start at `/app/resumes/new`. The user picks a template and an accent color, and the resume is created with that template, color, and the template's default font. From the same page, **Already have a resume?** uploads a file and opens the import review.

**See examples** on that page opens `/app/examples`: eighteen invented resumes, searchable by job and filtered by field. Each has a page at `/app/examples/:key`, drawn with its own template. The people and employers are invented; licenses and the bodies that issue them are real.

- Choosing a reason under **Why it works** marks the words that show it. The marks are drawn by the browser on top of the page (CSS custom highlights), so templates don't need to support them. Browsers without them show the resume unmarked.
- **Your starting page** shows the same sections with writing hints in place of the example's text.
- The examples, reasons, and hints are in `web/src/lib/example-resumes.ts`. Every example needs four reasons and a hint for each job and skill group. Tests check that each marked phrase is on the page.
- **Use this structure** creates a resume with the example's template, section order, section titles, and skill headings, plus blank entries for its jobs, education, certifications, languages, projects, awards, and any extra sections. `resumeFromExample` builds it from blank entries and never copies the example's text; a test checks this for every example.
- The new resume stores only the example's key, in `layout.exampleKey`. The Builder looks up that example's hints and shows them as placeholders in empty job lines, skills, and the summary. The graduate example also has hints for job titles, because its entries include a society role and a project. They are never part of the content, so they can't be saved, checked, or exported.
- Skill headings alone don't mark the Skills step as "to fix". That starts with the first skill. Finish still lists every blank entry.

A resume also gets an internal library name. It is never used as the candidate's name, headline, or export title.

## 3. Guided steps

The editor lives at `/app/resumes/:resumeId/build/:stage` and has seven steps:

| Step | Route key | What the user adds |
| --- | --- | --- |
| 1. Heading | `heading` | Full name, professional headline, country or region, city, postcode, phone, email, labelled links, and an optional profile photo |
| 2. Education | `education` | Degree or qualification, institution, field of study, location, dates, and coursework, honors, or description |
| 3. Experience | `experience` | Job title, employer, location, employment type, dates or "I currently work here", and achievement bullets |
| 4. Skills | `skills` | Skill groups, each with a category and comma-separated items |
| 5. More sections | `additional` | Projects, certifications, awards, languages, and up to six more sections: ready-made ones (Volunteering, Courses, Publications, Talks, Memberships, Interests, References, from `web/src/lib/section-presets.ts`) or the user's own |
| 6. Summary | `summary` | A short professional summary |
| 7. Finish | `finalize` | Design, preview, health review, spellcheck, export, versions, and job checks |

The steps are links along the top of the page, in any order, with the resume name, save status, and health score above them. A step the user has started shows how many things are left, such as "2 to fix". Steps with nothing in them are not flagged. **Next** saves and moves on, or lists what is missing on the current step instead of erasing anything.

The form is on the left and a live preview of the resume on the right. On phones the preview is below the form.

Repeatable entries (education, experience, projects, certifications, awards, and custom entries) are rows with **Edit**. One is open at a time, with **Done**, **Move up**, **Move down**, and **Delete**. Skill groups, languages, and bullets are edited in place. An entry that is incomplete shows an app-level warning such as "Add the job title." that never appears in the document. An empty entry, and a section with no content, are left out of the resume.

### 3.1 Profile photo

The Heading step has an optional **Profile photo** section. The browser crops the chosen JPEG, PNG, or WebP to a square (a little above center, where faces usually are) and re-encodes it as a JPEG of at most 512 px, which also drops metadata such as GPS position. Only that JPEG is uploaded. It lists the templates that show a photo, warns when the current template doesn't, and notes that photos are usual in much of Europe, Asia, and the Middle East but usually left off in the US, UK, Canada, and Australia.

Only templates marked **Photo** show it (Sidebar, Bold Header, Portrait, Horizon, Studio, Harbor, Salon, and Frame). Other templates leave it out, so switching templates never loses it. **Show my photo** on Finish hides it on this resume without deleting it.

The photo belongs to the resume rather than its content: it isn't sent to the AI, isn't in the text export, and isn't part of saved versions, so restoring a version keeps the current photo. Imported and tailored drafts start without one. Deleting the resume deletes the photo.

### 3.2 Saving

Changes autosave. The header shows **Saving...**, **Saved**, **Offline**, or **Not saved**, with a bar and **Try again** when a save fails. Unsaved edits are also kept in the browser's local storage, so they can be recovered after a failed save or a closed tab. Saves send `expectedUpdatedAt`, so two tabs can't silently overwrite each other, and a save is skipped when nothing changed.

## 4. AI suggestions

AI suggestions are optional and never added without a click. The server validates every response and removes anything that breaks dawn's rules. If the AI provider is unavailable, the Builder shows clearly labelled rule-based examples with a notice instead.

All three suggestion types use the user's career preferences from Settings (target role, industry, experience level) when the resume doesn't say. The prompts treat these as context, not permission to claim seniority.

### 4.1 Skills

On the Skills step the user can enter a target role and ask for role-aware suggestions. Clicking a suggestion adds it to the chosen group; clicking it again removes it. Suggestions already on the resume are left out.

### 4.2 Summary drafts

On the Summary step the user can ask for up to three drafts based on their saved resume. Each has a title, and the user chooses **Use this draft** or **No thanks**. A draft replaces the summary, and **Undo** brings the old text back. Drafts must:

- Have at most three sentences.
- Use no personal pronouns and not include the person's name.
- Add no number that isn't already on the resume.
- Avoid filler such as "results-driven" and pass the same content checks as a written summary.

### 4.3 Experience bullets

Each experience entry has a **Suggest a line** button. Suggestions are offered one at a time, with **Yes, add it** and **No thanks**. The request sends the entry's job title, employer, employment type, whether it is current, and its existing bullets. The server adds the rest of the resume and the user's industry and experience level.

The AI suggests three to five bullets describing work that is common for that job title, preferring skills and tools already on the resume. Bullets use the present tense for a current role and the past tense otherwise. Each one comes with a note on what to confirm. Because these describe typical duties, the user must check that each one is true before adding it.

The server drops a suggestion that:

- Repeats or closely rewords an existing bullet.
- Contains a number that isn't on the resume or in the entry.
- Has a placeholder such as `[metric]`, `XX%`, or `TBD`.
- Only repeats the job title, employer, location, or dates.

When nothing is left, a note asks the user to add a job title or write their own bullet. Without a job title, the AI returns no suggestions.

## 5. Finish

Finish has the design on the left, the preview in the middle, and downloads and checks on the right. On phones they stack, with the preview between them.

- **Design**: the current template and two others to switch to, the template gallery (**See all twenty templates**, with **ATS-safe** and **With photo** filters), **Show my photo** for photo templates, five accent colors (the API also accepts any hex color), 15 fonts, font size (Small, Normal, or Large), bold body text, section, paragraph, and line spacing, page margins (top and bottom, left and right), and section order (drag rows or use the arrows).
- **Preview**, with **Show where pages end** when there is more than one page. It uses the same renderer as the PDF.
- **Health**: the score, the biggest gain with a link to its step, and under **See the scores** four lenses (ATS Compatibility, Resume Completeness, Writing Quality, and Career Impact) and the next recommendations, using the same scoring as the [Resume Checker](resume-checker.md). The rule-based part updates as the resume changes; an AI review runs on request and is marked out of date after later edits.
- **Spelling and grammar** in US or UK English, with **Ignore** and **Add to dictionary**. Ignored rules and dictionary words are saved with the layout, never in the resume.
- **What to fix**: dawn lists missing fields and content problems (placeholders, duplicate bullets, bullets that only repeat the job details, impossible dates, empty entries) with a link to each one. When nothing is left, the title says **Your resume is ready** and Dee, the mascot, stands on the preview (never in the PDF or a print). Downloading with something left to fix asks first: **Fix it first** or **Download anyway**.
- **Actions**: **Download PDF** (made on the server), **Download as text** (made in the browser), **Check it against a job**, **Save version**, and **Save and go to Overview**.

**Check it against a job** saves the draft and opens the [ATS Checker](ats-checker.md) with this resume selected. When the check starts, dawn saves a version if the draft has changed, so the report matches the text that was scored.

## 6. Import to Builder

An uploaded PDF, DOCX, or TXT resume can become a new Builder resume:

1. The user chooses **Edit in Builder** on an upload in the ATS Checker or Resume Checker, or uploads on the template page.
2. `/app/resumes/import/:sourceResumeId` shows what dawn read, section by section, next to the original text. Each section and entry has a checkbox, text dawn could not place is listed under **Not placed**, and a template preview updates as entries are unticked.
3. Creating the resume opens the Builder with a one-time "Imported from" banner. The upload is not changed.

How dawn reads the file:

- **PDF page order**: PDFs are read by position on the page, not in the order the file draws them. A sidebar is read before the main column, labels and right-aligned dates stay on their row, wrapped lines are joined, and letter-spaced names and headings are recognised. Older uploads are read again when previewed, so they benefit too.
- **Rule-based parser**: always runs. It reads contact details, summary, experience, education, skills (including "Tools:" groups), projects (with technologies and their first link), certifications, awards, and languages. It only copies text from the file.
- **AI structuring**: with a real AI provider, the AI also sorts the text. Every value it returns must appear in the file or it is dropped, and each section uses the AI result when it found something and the rule-based one otherwise. Jobs, education, and projects that the AI skipped but the rules found are added back in resume order. If the AI fails, the rule-based result is used with a notice.

Import previews count as AI usage and are limited to 20 per user per hour.

## 7. Tailored copies

From a job-match report, **Tailor a copy for this job** creates a separate Builder resume for that job (see [ATS Checker](ats-checker.md#5-tailoring)). It opens with a banner offering **Check against <job>**. The original resume is not changed.

## 8. Document and template contract

The renderer receives structured facts and presentation settings. It never renders form placeholders, editor warnings, toolbar controls, internal names, or AI metadata.

### 8.1 Content

```ts
type ResumeContent = {
  contact: {
    name: string;
    headline?: string;
    country?: string;
    city?: string;
    postcode?: string;
    location?: string;
    phone?: string;
    email?: string;
    links?: Array<{ label: string; url: string }>;
  };
  summary?: string;
  education: EducationEntry[];
  experience: ExperienceEntry[];
  skills: SkillGroup[];          // { id, category, items: string[] }
  projects?: ProjectEntry[];
  certifications?: CertificationEntry[];
  awards?: AwardEntry[];
  languages?: LanguageEntry[];
  customSections?: CustomSection[];
};
```

Repeatable entries have stable IDs and explicit order. Empty and whitespace-only values are not rendered, and a section with nothing to render is omitted.

### 8.2 Layout

```ts
type ResumeLayout = {
  templateKey: TemplateKey;            // see the template walkthrough
  accentColor: string;                 // slate, teal, navy, burgundy, forest, or #rrggbb
  typographyKey: FontKey;              // 15 fonts
  boldBody: boolean;
  densityKey: "compact" | "comfortable" | "airy";
  sectionSpacing: number;              // 8–28 pt
  paragraphSpacing: number;            // 0–10 pt
  lineSpacing: number;                 // 1.1–1.8
  pageMargin: { top: number; bottom: number; left: number; right: number }; // 10–30 mm
  spellcheckLanguage: "en-US" | "en-GB";
  ignoredSpellcheckRules: string[];
  spellcheckDictionaryWords: string[];
  sectionOrder: string[];              // section keys, "customSections", or "custom:<id>"
  atsSafe: boolean;
  exampleKey?: string; // the example resume it was started from
  showPhoto: boolean;                  // photo templates show the profile photo; defaults to true
};
```

Legacy `tight`, `standard`, and `generous` spacing values are converted when an older layout is loaded.

### 8.3 Preview and export parity

The template thumbnails, the editor preview, the Finish page, and the PDF all render through the same `BuilderResumePaper` component. The API makes PDFs by opening the web app's `/print/resume/:id` page in headless Chromium with a two-minute token (see [api/README.md](../../api/README.md)).

## 9. API

All routes are under `/v1/resumes` and owner-scoped.

| Route | Purpose |
| --- | --- |
| `GET /`, `POST /` | List or create Builder resumes. `POST` also accepts `importedFromResumeId` or `tailoredFromAnalysisId`. |
| `GET`, `PATCH`, `DELETE /:resumeId` | Read, autosave, or archive a resume |
| `GET /:resumeId/preview` | Saved content and layout for preview |
| `GET`, `POST /:resumeId/versions` | List versions or save an immutable one with an optional label |
| `POST /:resumeId/validate` | Content issues before export |
| `POST /:resumeId/spellcheck` | Spellcheck through the self-hosted LanguageTool service |
| `GET /:resumeId/health`, `POST /:resumeId/health/review` | Resume health lenses and the AI review |
| `POST /:resumeId/ai/skill-suggestions` | Skill suggestions |
| `POST /:resumeId/ai/summary-suggestions` | Up to three summary drafts |
| `POST /:resumeId/ai/experience-suggestions` | Bullet suggestions for one experience entry |
| `GET`, `PUT`, `DELETE /:resumeId/photo` | Read, replace, or remove the profile photo. `GET` answers 204 when there is none. |
| `POST /:resumeId/print-token`, `GET /:resumeId/print-data`, `POST /:resumeId/export/pdf` | PDF export. `print-data` includes the photo as a data URL. |
| `POST /v1/resume-sources/:resumeId/builder-import/preview` | Read an upload into Builder sections without saving |

Suggestion responses are never saved by these endpoints. They are marked `reviewRequired` and carry a `source` of `provider`, `deterministic`, or `deterministic-fallback`, with a `notice` on fallback.

## 10. Not built yet

- DOCX export. PDF and plain text are available.
- A screen to browse, compare, or restore saved versions. Versions are saved and used by job checks and applications, and the API can list them.
- AI rewording of a bullet the user wrote (a "Strengthen" action).
- A mobile-specific layout beyond the responsive web app.
