-- CreateEnum
CREATE TYPE "ResumeSourceType" AS ENUM ('BUILDER', 'IMPORTED');

-- CreateEnum
CREATE TYPE "ResumeFileFormat" AS ENUM ('PDF', 'DOCX', 'TXT');

-- CreateEnum
CREATE TYPE "ResumeFileStatus" AS ENUM ('PROCESSING', 'READY', 'FAILED');

-- AlterTable
ALTER TABLE "Resume" ADD COLUMN     "sourceType" "ResumeSourceType" NOT NULL DEFAULT 'BUILDER';

-- CreateTable
CREATE TABLE "ResumeFile" (
    "id" TEXT NOT NULL,
    "resumeId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "format" "ResumeFileFormat" NOT NULL,
    "storageKey" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "pageCount" INTEGER,
    "extractedText" TEXT NOT NULL,
    "extractionStatus" "ResumeFileStatus" NOT NULL DEFAULT 'PROCESSING',
    "extractionWarningsJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResumeFile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ResumeFile_resumeId_createdAt_idx" ON "ResumeFile"("resumeId", "createdAt");

-- AddForeignKey
ALTER TABLE "ResumeFile" ADD CONSTRAINT "ResumeFile_resumeId_fkey" FOREIGN KEY ("resumeId") REFERENCES "Resume"("id") ON DELETE CASCADE ON UPDATE CASCADE;
