-- CreateEnum
CREATE TYPE "ResumeCheckStatus" AS ENUM ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ResumeCheckJobStatus" AS ENUM ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED');

-- CreateTable
CREATE TABLE "ResumeCheck" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "resumeId" TEXT NOT NULL,
    "resumeVersionId" TEXT NOT NULL,
    "status" "ResumeCheckStatus" NOT NULL DEFAULT 'QUEUED',
    "overallScore" INTEGER,
    "grade" TEXT,
    "scoringVersion" TEXT NOT NULL DEFAULT 'resume-health-v1',
    "parserVersion" TEXT NOT NULL DEFAULT 'resume-parser-v1',
    "documentSynopsisJson" JSONB,
    "dataIdentificationJson" JSONB,
    "lexicalAnalysisJson" JSONB,
    "semanticAnalysisJson" JSONB,
    "recommendationsJson" JSONB,
    "aiMetadataJson" JSONB,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "errorCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ResumeCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResumeCheckJob" (
    "id" TEXT NOT NULL,
    "resumeCheckId" TEXT NOT NULL,
    "status" "ResumeCheckJobStatus" NOT NULL DEFAULT 'QUEUED',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lockedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "lastError" TEXT,

    CONSTRAINT "ResumeCheckJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ResumeCheck_userId_createdAt_idx" ON "ResumeCheck"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "ResumeCheck_resumeId_createdAt_idx" ON "ResumeCheck"("resumeId", "createdAt");

-- CreateIndex
CREATE INDEX "ResumeCheck_status_createdAt_idx" ON "ResumeCheck"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ResumeCheckJob_resumeCheckId_key" ON "ResumeCheckJob"("resumeCheckId");

-- CreateIndex
CREATE INDEX "ResumeCheckJob_status_availableAt_idx" ON "ResumeCheckJob"("status", "availableAt");

-- AddForeignKey
ALTER TABLE "ResumeCheck" ADD CONSTRAINT "ResumeCheck_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResumeCheck" ADD CONSTRAINT "ResumeCheck_resumeId_fkey" FOREIGN KEY ("resumeId") REFERENCES "Resume"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResumeCheck" ADD CONSTRAINT "ResumeCheck_resumeVersionId_fkey" FOREIGN KEY ("resumeVersionId") REFERENCES "ResumeVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResumeCheckJob" ADD CONSTRAINT "ResumeCheckJob_resumeCheckId_fkey" FOREIGN KEY ("resumeCheckId") REFERENCES "ResumeCheck"("id") ON DELETE CASCADE ON UPDATE CASCADE;
