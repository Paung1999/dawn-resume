# dawn

dawn is a job-search workspace for building, checking, and tailoring resumes. It has:

- **Resume Builder**: a guided, seven-step editor with designed templates (some with an optional profile photo), a live paper preview, spellcheck, a health review, saved versions, and PDF or text export.
- **Import to Builder**: turns an uploaded PDF, DOCX, or TXT resume into an editable Builder resume after you review what dawn read.
- **ATS Checker**: scores an uploaded or Builder resume against a saved job description and explains the score.
- **Tailoring**: makes a separate copy of a Builder resume for one job, using skills you confirm and AI rewordings of your own bullets.
- **Resume Checker**: a health check of an uploaded resume with no job description needed.
- **Applications**: tracks each saved job from Saved to Offer, with dates, notes, the exact resume version sent, and a cover letter.
- **Settings**: theme, name, career preferences, password, and account deletion.

There is also a mobile app for iOS and Android in [mobile/](mobile/README.md), built with React Native and Expo. It uses the same API.

AI is optional. AI output is only a suggestion until you accept it, and dawn checks it against your own resume so it can't add facts you didn't write. Without an AI provider, or when it fails, dawn falls back to its own rule-based results.

## Run the web app and API separately

Open two PowerShell terminals at the project root and leave both running.

### Terminal 1: API

```powershell
cd api
docker compose up -d db
npm run dev
```

The API listens at `http://127.0.0.1:4000`. If this is a fresh database, apply migrations and seed the demo account once:

```powershell
npx prisma migrate deploy
npm run prisma:seed
```

Copy `api/.env.example` to `api/.env` first. By default `AI_PROVIDER=mock` gives deterministic local results. To use a real model, set `AI_PROVIDER=openai-compatible` with `AI_BASE_URL`, `AI_API_KEY`, and `AI_MODEL`. See [api/README.md](api/README.md) for every setting.

### Terminal 2: Web

```powershell
cd web
npm run dev
```

Open `http://localhost:5173`. The web dev server uses this fixed port so it matches the API's local CORS origin. If Vite says port 5173 is already in use, stop the other Vite process before starting it again.

## Run the tests

Run every check at once from the project root. It runs the API, web, and mobile typechecks and tests, and stops at the first failure:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/check.ps1
```

Or run one app's checks from its folder:

```powershell
cd api
npm run typecheck
npm test
```

```powershell
cd web
npm run typecheck
npm test
```

The web tests are unit and component tests (Vitest and Testing Library in a simulated browser). They don't need the API, a database, or a dev server. Use `npm run test:watch` in `web` to rerun them as you edit. Test files sit next to the code they cover, named `*.test.ts` or `*.test.tsx`.

The PDF visual tests (`npm run test:pdf` in `api`) need the API, database, and web app running. See [api/README.md](api/README.md).

## Documentation

| Document | What it covers |
| --- | --- |
| [WALKTHROUGH.md](WALKTHROUGH.md) | A short path through every feature, plus routes and the project map |
| [api/README.md](api/README.md) | API setup, environment settings, AI providers, and every endpoint |
| [mobile/README.md](mobile/README.md) | Running the mobile app on a phone, an emulator, or in a browser |
| [docs/features/resume-builder.md](docs/features/resume-builder.md) | Resume Builder, Import to Builder, and Builder AI suggestions |
| [docs/features/ats-checker.md](docs/features/ats-checker.md) | Job-match checks, scoring v2, tailoring, and progress across checks |
| [docs/features/resume-checker.md](docs/features/resume-checker.md) | The standalone resume health check |
| [docs/features/applications-and-cover-letters.md](docs/features/applications-and-cover-letters.md) | The Applications tracker and cover letters |
| [docs/features/resume-template-walkthrough.md](docs/features/resume-template-walkthrough.md) | How templates work and how to add one |
| [docs/REVIEW-AND-ROADMAP.md](docs/REVIEW-AND-ROADMAP.md) | App review and the feature roadmap |
