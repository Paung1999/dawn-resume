-- CreateTable
CREATE TABLE "ResumePhoto" (
    "resumeId" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ResumePhoto_pkey" PRIMARY KEY ("resumeId")
);

-- AddForeignKey
ALTER TABLE "ResumePhoto" ADD CONSTRAINT "ResumePhoto_resumeId_fkey" FOREIGN KEY ("resumeId") REFERENCES "Resume"("id") ON DELETE CASCADE ON UPDATE CASCADE;
