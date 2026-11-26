import { Prisma } from "@prisma/client";
import { prisma } from "../../db";
import { AppError } from "../../utils/errors";

export type SnapshotResume = {
  id: string;
  sourceType: "BUILDER" | "IMPORTED";
  contentJson: Prisma.JsonValue;
  layoutJson: Prisma.JsonValue | null;
  plainText: string;
};

/**
 * Returns the resume version that represents the resume right now. Uploads never change, so their
 * latest version is used. A Builder resume is a draft that keeps changing, so when its text differs
 * from the latest saved version, a new version is saved first with the given label. This ties a job
 * check, or a sent application, to the exact text involved.
 */
export async function snapshotVersion(resume: SnapshotResume, label: string, userId: string) {
  const latest = await prisma.resumeVersion.findFirst({ where: { resumeId: resume.id }, orderBy: { versionNumber: "desc" } });
  if (resume.sourceType !== "BUILDER" || (latest && latest.plainText === resume.plainText)) return latest;

  try {
    return await prisma.$transaction(async (tx) => {
      const newest = await tx.resumeVersion.findFirst({
        where: { resumeId: resume.id },
        orderBy: { versionNumber: "desc" },
        select: { versionNumber: true }
      });
      return tx.resumeVersion.create({
        data: {
          resumeId: resume.id,
          versionNumber: (newest?.versionNumber ?? 0) + 1,
          label: label.slice(0, 120),
          contentJson: resume.contentJson as Prisma.InputJsonValue,
          layoutJson: (resume.layoutJson ?? Prisma.JsonNull) as Prisma.InputJsonValue,
          plainText: resume.plainText,
          createdBy: userId
        }
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError(409, "RESUME_VERSION_CONFLICT", "The resume changed while it was being saved. Try again.");
    }
    throw error;
  }
}
