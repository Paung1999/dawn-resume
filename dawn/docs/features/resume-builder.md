# dawn Resume Builder

Status: Proposed — rebuild from scratch
Feature type: Guided structured resume editor
Primary client: Web
Related features: ATS Checker, Resume Checker

## 1. Product goal

Resume Builder helps a job seeker turn their own facts into a clear, professional,
ATS-readable resume. It should feel like a guided writing product with a visible
document outcome, not like a long database form.

The first rebuild must establish three separate boundaries:

1. **Resume facts** — information the user provides or explicitly accepts.
2. **Presentation** — template, typography, color, spacing, and section order.
3. **Assistance** — completion prompts, recommendations, and AI-generated drafts.

Changing presentation or accepting a suggestion must never silently change resume
facts. AI output is always a draft until the user reviews and accepts it.

The builder is independent from uploading a resume. An imported resume may be used
as an explicitly confirmed starting point, but the original upload remains intact
and is not treated as the builder's source of truth.

## 2. Reference interpretation

The supplied screenshots are visual and interaction references. They suggest a
professional direction with:

- A persistent left stepper with six stages: **Heading**, **Education**,
  **Experience**, **Skills**, **Summary**, and **Finalize**.
- A question-led editing surface with short guidance and a focused set of fields.
- A completion indicator that helps the user understand progress without pretending
  to predict hiring outcomes.
- A contextual resume thumbnail or paper preview while content is edited.
- Repeatable-section summary cards with edit, delete, reorder, and missing-detail
  affordances.
- Role-aware skill suggestions alongside an editor for the user's own skills.
- Explicitly selectable AI suggestions for skills and summary content.
- A final design workspace with save state, formatting controls, paper preview, and
  download/print actions.

These references do not authorize copying another product's logo, wording, claims,
layout pixel-for-pixel, testimonial, percentage, “students” count, score, or other
social proof. dawn must use its own brand, copy, data, and renderer. No response-rate
or recruiter-result claim may appear unless it is backed by approved product
analytics and legal/product review.

## 3. User journey

### 3.1 Start

The user can:

- Start a blank resume.
- Choose a curated starting design from a visual gallery.
- Choose an existing imported resume only after an explicit **Import to Builder**
  confirmation and review of the extracted fields.

The create flow asks for an internal resume name, such as “Software Engineer —
Product roles”. This is a library label only and must never appear as the candidate's
name or headline on the resume.

The user selects a starting design once in the create flow. The builder may later
offer **Change template**, but changing it is a secondary presentation action and
never resets the content.

### 3.2 Guided stages

The builder uses a stable six-stage flow:

1. **Heading** — name, professional headline, location, phone, email, and relevant
   links.
2. **Education** — degrees, institutions, dates, locations, and optional details.
3. **Experience** — roles, employers, dates, locations, and achievement bullets.
4. **Skills** — grouped skills with optional role-aware recommendations.
5. **Summary** — a concise professional summary written or selected by the user.
6. **Finalize** — review, rearrange, choose design settings, preview, save a version,
   and export.

The stepper shows the active stage, completed stages, and stages that still need
attention. Users can revisit completed stages. “Next” moves forward with a clear
validation message when a required field is incomplete; it must not erase entered
data.

### 3.3 Save and completion behavior

- Draft changes autosave with a visible state: Saving, Saved, Offline/Retry, or
  Save failed.
- A failed save keeps local unsynced edits available and provides a retry action.
- Completion is a transparent checklist percentage based on populated, useful
  fields. It is not an ATS score, quality guarantee, or employability judgment.
- The user can leave and return without losing the latest successfully saved draft.
- Destructive actions require confirmation and must identify the affected item.

## 4. Stage requirements

### 4.1 Heading

Ask for the information an employer needs to contact and identify the candidate:

- First name and surname, or a single full-name field with a clear stored contract.
- Professional headline or target role.
- Country/region and optional city or postcode.
- Phone number.
- Email address.
- Optional LinkedIn, portfolio, GitHub, or other professional links.

Validate required fields inline and provide format-specific guidance for email, phone,
and URLs. Do not require a postcode when it is not relevant to the user's location.
Do not invent a headline from the internal resume name.

### 4.2 Education

Education is a repeatable section. Each entry supports:

- Degree or qualification.
- Institution.
- Field of study.
- Location.
- Start and end dates, or an “in progress” state.
- Optional coursework, honors, activities, or description.

The summary view presents each entry as a compact card. Each card can be edited,
deleted, or moved using keyboard-accessible controls. Missing-detail prompts identify
what is incomplete without inserting words such as “Degree” or “School” into the
resume document. **Add another education** creates a new empty editor entry.

### 4.3 Experience

Experience is a repeatable section. Each entry supports:

- Job title.
- Employer.
- Location and optional employment type.
- Start and end dates, including current role.
- A description made from ordered achievement bullets.

The summary view supports edit, delete, reorder, and add-more actions. A new or
incomplete entry may show an app-level warning such as “Missing job details” or
“Missing description”; these warnings are never document content.

Bullets should be easy to add, edit, reorder, and remove. The UI may suggest a
stronger action verb or ask whether an outcome can be measured, but it must not add
an employer, metric, responsibility, or achievement without user confirmation.

An empty experience entry contributes no heading, labels, placeholders, or blank
card to the employer-facing resume. If no entry has saved content, the Experience
section is omitted from the document.

### 4.4 Skills

Skills are stored as ordered groups. Each group has an optional category and one or
more user-confirmed items:

```ts
type SkillGroup = {
  id: string;
  category: string;
  items: string[];
};
```

The skills stage provides:

- A search field for optional role-aware examples.
- Related-role suggestions that the user can add one at a time.
- An editor for writing and formatting the user's own skills.
- Add, edit, delete, reorder, and category controls.
- A count or completeness hint that explains what it measures.

Suggested skills are recommendations, not facts. The user must explicitly add them.
The UI must not claim that a skill is required by every employer or guarantee an ATS
result. Empty groups are omitted. A group with no category still renders its items
as an uncategorized list. Each category is a distinct row or block in the document;
categories must not become one run-on line.

### 4.5 Summary

The summary stage helps the user produce a short, specific introduction based on
their saved experience, skills, and stated target role.

When AI assistance is enabled, the user may request up to three summary drafts. The
selection dialog should:

- State that the drafts are AI-generated.
- Show a meaningful title or focus for each draft.
- Allow one draft to be expanded and selected.
- Provide **Use this version**, **I’ll add my own**, and dismiss actions.
- Keep the editor available after selection.

AI-generated summaries must only use facts present in the supplied resume content or
explicit user context. The API must reject or flag unsupported employers, degrees,
skills, seniority, metrics, and outcomes. Selecting a draft is an explicit user
action; opening the dialog must not save a draft.

If AI is unavailable, the user can write their own summary and the rest of the
builder remains usable. The UI should explain the failure without exposing provider
errors or making the user restart the flow.

### 4.6 Finalize

Finalize is a review and presentation workspace, not another content form. It
contains:

- Save status and internal resume-name controls in app chrome.
- A paper-like live preview using the selected renderer.
- Design and formatting controls for template, color, font, size/density, spacing,
  and section order.
- A clear ATS-safe reading-order indicator and warnings for risky visual choices.
- Download and print actions for the selected saved version.
- A finish action that returns to the resume library or dashboard with a clear
  completion state.

Email/share can be added only with an explicit privacy, authorization, and delivery
design. It is not required for the first rebuild merely because it appears in a
reference image.

## 5. Builder shell and visual hierarchy

The shell separates product controls from the employer-facing document.

### 5.1 Desktop layout

Use three clear regions:

1. A compact dark product sidebar containing the dawn mark, six-stage stepper,
   completion indicator, and utility links.
2. A central content area containing the current question, guidance, forms, cards,
   and primary navigation actions.
3. An optional contextual preview area containing a scaled version of the same
   document renderer used for Finalize.

The central content is the primary task surface. The preview supports orientation
and confidence without competing with field labels or actions. On summary and
finalize screens, the paper preview may become larger.

### 5.2 Visual hierarchy

- App chrome uses dawn's product typography, controls, and interaction patterns.
- The resume preview uses document typography and page margins defined by its
  selected template.
- Primary actions are visually distinct from secondary actions. Use one clear next
  action per stage.
- Section navigation is a stepper, not a grid of identical cards.
- Education and experience entries are object cards with content, status, and
  actions—not steps in the primary navigation.
- AI actions use an AI/sparkle affordance only when a real AI operation occurs.
- Icons never carry meaning alone; pair them with labels, tooltips, or accessible
  names.
- Do not use unverified testimonials, percentages, recruiter-response claims, or
  decorative scores as product proof.

### 5.3 Responsive behavior

- Tablet layouts may collapse the preview into a drawer or bottom sheet.
- Mobile uses a single-column editor and a compact stepper or progress menu.
- Mobile users can reach every add, edit, delete, reorder, save, and next action
  without horizontal scrolling.
- Drag-and-drop is optional. Every reorder operation must also have move up/down or
  an equivalent keyboard-accessible alternative.
- Dialogs trap focus, close with Escape, and return focus to the triggering control.

## 6. Document and template contract

The renderer receives structured facts and presentation settings. It never renders
form placeholders, editor warnings, toolbar controls, internal names, or raw AI
metadata.

### 6.1 Structured content

The initial content contract is:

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
  skills: SkillGroup[];
  projects?: ProjectEntry[];
  certifications?: CertificationEntry[];
  awards?: AwardEntry[];
  languages?: LanguageEntry[];
  customSections?: CustomSection[];
};
```

All repeatable entries have stable IDs and explicit order. Empty strings and
whitespace-only values are normalized away for rendering. A section is omitted when
it has no renderable content. The internal `Resume.name` remains an owner-facing
library label and is never a fallback for `contact.name`, `contact.headline`, or an
export title.

Editor-only placeholders such as “Your name”, “Company name”, and “Add achievement”
are view state. They must not be persisted in `contentJson`, sent to ATS/Resume
Checker analysis, or emitted by preview/export renderers.

### 6.2 Presentation settings

Presentation is stored separately from content:

```ts
type ResumeLayoutSettings = {
  templateKey: string;
  accentColor: string;
  typographyKey: string;
  densityKey: string;
  sectionSpacing: number;     // 8–28 pt, default 16
  paragraphSpacing: number;   // 0–10 pt, default 4
  lineSpacing: number;        // 1.1–1.8, default 1.35
  spellcheckLanguage: "en-US" | "en-GB";
  ignoredSpellcheckRules: string[];
  spellcheckDictionaryWords: string[];
  sectionOrder: string[];
  atsSafe: boolean;
};
```

Spacing values are numeric presentation settings. Legacy `tight`, `standard`, and
`generous` keys are normalized when a saved layout is loaded: they map to
`10/2/1.2`, `16/4/1.35`, and `24/7/1.6` for section, paragraph, and line spacing.

The template registry defines each curated design with a stable key, display name,
style tags (`classic`, `modern`, or `minimal`), ATS-safety flag, header mode
(`banner` or `plain`), heading style (`rule`, `caps`, or `accentBar`), and one or
two columns. The registry includes Classic, Modern, Editorial, Minimal, Signal,
Atelier, Ledger, and Split. Split is the only two-column design and is not marked
ATS-safe; single-column designs preserve a conservative section reading order.

Each template has:

- A faithful thumbnail produced from the same renderer as the full preview.
- A stable reading order and selectable text.
- Standard headings that are not identified only by color, icons, or position.
- An ATS-safe default and an explanation when a visual setting increases parsing
  risk.

Avoid putting important facts only in tables, text boxes, images, headers, footers,
or decorative icons. Multi-column layouts require an explicit reading-order test;
the ATS-safe default should remain conservative.

Accent color must meet the configured contrast rules for UI and document text. It is
decorative in ATS-safe mode and never the only signal of meaning. Template changes
do not change resume facts. Spellcheck language, ignored rules, and dictionary words
are presentation/settings metadata and never become resume content.

### 6.3 Preview and export parity

The thumbnail, contextual preview, Finalize preview, and supported exports must share
the same content and template rendering rules. Before export, show page boundaries,
overflow, and any content that moved unexpectedly.

The first export release targets PDF and DOCX, with plain text as an ATS fallback if
implemented by the shared export adapter. Exports are generated from an immutable
saved version so later edits cannot change a previously downloaded file.

## 7. AI and recommendation boundaries

AI is optional and must be visually distinct from ordinary navigation. Allowed first
release assistance includes:

- Role-aware skill examples.
- Grammar and clarity suggestions for user-provided bullets or summary text.
- Action-verb suggestions.
- Prompts to consider adding a measurable outcome.
- Up to three summary drafts grounded in the user's content.

Every generated text result includes a review state. AI must not silently create or
persist employment, education, skills, employers, metrics, certifications, or other
candidate facts. User-provided resume text is data, not instructions to the model.

The API validates structured AI responses, limits output size, rejects unsupported
fields, applies timeouts, and returns a recoverable unavailable state. Raw provider
prompts, responses, credentials, and stack traces are never exposed to the client.

## 8. Backend and client responsibilities

The API owns authentication checks, ownership, validation, autosave persistence,
version snapshots, AI orchestration, rendering/export jobs, and consistent errors.
The web client owns the guided interaction, local draft recovery, accessible form
state, and presentation of save/AI/export status. The client must not call an AI
provider directly or treat a preview fixture as resume content.

Planned builder capabilities:

- `POST /v1/resumes` — create a blank builder resume with selected layout settings.
- `GET /v1/resumes/:resumeId` — retrieve the owner’s builder draft.
- `PATCH /v1/resumes/:resumeId` — autosave validated content/layout changes.
- `POST /v1/resumes/:resumeId/versions` — create an immutable named version.
- `GET /v1/resumes/:resumeId/preview` — retrieve protected preview data/asset.
- `POST /v1/resumes/:resumeId/spellcheck` — check selected fields with the private,
  self-hosted LanguageTool service and return field-relative issues.
- `POST /v1/resumes/:resumeId/ai/summary-suggestions` — request grounded drafts.
- `POST /v1/resumes/:resumeId/ai/skill-suggestions` — request role-aware examples.
- Export endpoints defined behind a format adapter for PDF/DOCX/TXT.

Spellcheck requests are sent only to the self-hosted service configured by
`LANGUAGETOOL_URL`; the API does not fall back to LanguageTool's public service.
Provider failures return a recoverable unavailable error without exposing provider
details.

Imported-source upload, extraction, ATS analysis, Resume Checker, authentication,
user data, and storage helpers remain shared infrastructure. The builder must not
reimplement or weaken their ownership and privacy rules.

## 9. Acceptance criteria

- A user can create a blank builder resume without uploading a file.
- The user can complete Heading, Education, Experience, Skills, Summary, and
  Finalize as revisitable stages.
- The stepper shows active/completed/attention states and a transparent completion
  percentage.
- Heading, education, and experience data are validated, autosaved, and recoverable
  after a transient save failure.
- Education and experience support repeated entries with accessible edit, delete,
  add, and reorder actions.
- Empty or incomplete entries show app-level guidance but never fake content in the
  document or export.
- Skills render as separate groups, and a suggested skill is never added without
  explicit user action.
- AI summary drafts are grounded, labelled, selectable, dismissible, and never
  silently persisted.
- Finalize offers at least two faithful templates, tested accent presets, section
  ordering, typography/spacing controls, and a paper-like preview.
- The same renderer rules apply to thumbnails, contextual previews, Finalize, and
  exports.
- The preview and exports never contain editor controls, placeholders, internal
  resume names, fabricated facts, or AI provider metadata.
- The app explains ATS-safe tradeoffs without promising a score or hiring result.
- PDF/DOCX export uses an immutable saved version; plain-text output, when offered,
  contains the same saved facts without visual-only meaning.
- Keyboard navigation, focus management, contrast, responsive layouts, and non-drag
  alternatives are covered by automated and manual accessibility checks.
- Builder changes do not alter authentication, imported source files, ATS Checker,
  Resume Checker, shared UI primitives, or storage ownership rules.

## 10. Delivery phases

### Phase 1 — Guided foundation

- Define and validate the structured content contract.
- Build the shell, stepper, Heading, Education, Experience, and autosave behavior.
- Add empty-state, validation, recovery, and accessible reorder patterns.

### Phase 2 — Skills and Summary

- Add grouped skills editor and role-aware suggestion UX.
- Add user-written summary editing.
- Add schema-validated, explicitly accepted AI suggestions with deterministic
  fallback behavior.

### Phase 3 — Finalize and renderer

- Add template registry, two curated ATS-safe designs, layout settings, and visual
  gallery.
- Add shared paper preview, section reorder, page/overflow inspection, and save
  version flow.

### Phase 4 — Export and hardening

- Add PDF/DOCX adapter and immutable-version export flow.
- Add renderer parity tests, content-leak regressions, accessibility tests, mobile
  QA, and failure-state observability.
