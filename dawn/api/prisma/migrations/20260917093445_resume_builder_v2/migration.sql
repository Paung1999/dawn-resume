/*
  Warnings:

  - You are about to drop the column `templateKey` on the `Resume` table. All the data in the column will be lost.
  - You are about to drop the `ExportJob` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "ExportJob" DROP CONSTRAINT "ExportJob_resumeId_fkey";

-- DropForeignKey
ALTER TABLE "ExportJob" DROP CONSTRAINT "ExportJob_userId_fkey";

-- AlterTable
ALTER TABLE "Resume" DROP COLUMN "templateKey";

-- DropTable
DROP TABLE "ExportJob";

-- DropEnum
DROP TYPE "ExportFormat";

-- DropEnum
DROP TYPE "ExportStatus";
