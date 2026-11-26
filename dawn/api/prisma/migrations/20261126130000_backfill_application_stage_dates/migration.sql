-- Jobs saved before application tracking have been "Saved" since they were created. The previous
-- migration filled statusChangedAt with the database's CURRENT_TIMESTAMP, which is in the database
-- server's time zone and can be hours off from the UTC times Prisma writes. Use the job's creation
-- time instead for jobs whose stage has never been changed.
UPDATE "JobDescription" AS job
SET "statusChangedAt" = job."createdAt"
WHERE NOT EXISTS (
  SELECT 1 FROM "ApplicationEvent" AS event WHERE event."jobDescriptionId" = job."id"
);
