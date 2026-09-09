# dawn API

The API for dawn's AI-powered resume ATS checker and resume builder.

## Stack

- Node.js + TypeScript
- Express
- Prisma + PostgreSQL
- JWT access/refresh authentication
- Provider-agnostic AI adapter
- Zod request validation
- PDF, DOCX, and TXT resume upload/extraction for the ATS Checker
- PDF and DOCX resume export from structured builder content

## Local setup

1. Copy .env.example to .env.
2. Start PostgreSQL with Docker Compose:

   docker compose up -d db

3. Install dependencies: npm install.
4. Generate Prisma client: npm run prisma:generate.
5. Apply a migration: npm run prisma:migrate -- --name init.
6. Seed local sample data: npm run prisma:seed.
7. Start the API: npm run dev.

The API runs at http://localhost:4000.

Resume uploads are stored under `UPLOAD_DIR` during local development. Configure `UPLOAD_DIR`, `MAX_UPLOAD_BYTES`, and `MAX_RESUME_PAGES` in `.env` as needed. Production should replace local storage with object storage while keeping the same API contract.

## AI analysis

Every analysis calls ResumeAiProvider.analyzeResume.

- AI_PROVIDER=mock provides deterministic local fixture output.
- AI_PROVIDER=openai-compatible calls an OpenAI-compatible /chat/completions endpoint.
- AI_API_KEY and AI_MODEL are required for the real provider.

The final score combines deterministic ATS signals with the AI result. AI output is schema-validated before persistence.

## Key endpoints

- GET /health
- POST /v1/auth/register
- POST /v1/auth/login
- POST /v1/auth/refresh
- GET /v1/auth/me
- GET/POST /v1/resumes
- POST /v1/resumes/uploads with multipart field `file`
- GET /v1/resumes/:resumeId/preview
- GET /v1/resumes/:resumeId/source-file
- GET /v1/resumes/:resumeId/export?format=PDF|DOCX
- POST /v1/resumes/:resumeId/convert-to-builder
- GET/POST /v1/jobs
- POST /v1/jobs/:jobId/extract
- POST /v1/analyses
- GET /v1/analyses/:analysisId

Analysis creation returns 202 Accepted; poll the analysis endpoint until its status is COMPLETED or FAILED.

## Resume Checker

Resume Checker is the standalone, no-job-required resume-health audit. It returns Document Synopsis, Data Identification, Lexical Analysis, and Semantic Analysis.

- POST /v1/resume-checks
- GET /v1/resume-checks
- GET /v1/resume-checks/:resumeCheckId
- GET /v1/resume-checks/:resumeCheckId/status
- POST /v1/resume-checks/:resumeCheckId/retry
- POST /v1/resume-checks/:resumeCheckId/cancel

Creation returns 202 Accepted. Poll the status endpoint until the check is COMPLETED or FAILED. The mock provider is used by default and still exercises the same schema-validated semantic contract as a real AI provider.
