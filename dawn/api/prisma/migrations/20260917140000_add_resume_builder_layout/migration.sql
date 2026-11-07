-- Add presentation settings separately from structured resume facts.
ALTER TABLE "Resume" ADD COLUMN "layoutJson" JSONB;
ALTER TABLE "ResumeVersion" ADD COLUMN "label" TEXT;
ALTER TABLE "ResumeVersion" ADD COLUMN "layoutJson" JSONB;
