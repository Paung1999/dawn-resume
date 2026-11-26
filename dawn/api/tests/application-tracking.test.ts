import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import express from "express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  jobDescription: { findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn(), findUniqueOrThrow: vi.fn() },
  applicationEvent: { create: vi.fn(), findMany: vi.fn() },
  analysis: { findMany: vi.fn() },
  resume: { findFirst: vi.fn() },
  transaction: vi.fn((operations: Promise<unknown>[]) => Promise.all(operations)),
  snapshotVersion: vi.fn()
}));

vi.mock("../src/db", () => ({
  prisma: {
    jobDescription: mocks.jobDescription,
    applicationEvent: mocks.applicationEvent,
    analysis: mocks.analysis,
    resume: mocks.resume,
    $transaction: mocks.transaction
  }
}));
vi.mock("../src/modules/resumeBuilder/versions", () => ({ snapshotVersion: mocks.snapshotVersion }));
vi.mock("../src/middleware/auth", () => ({
  authenticate: (req: { userId?: string }, _res: object, next: () => void) => {
    req.userId = "user-1";
    next();
  }
}));

import { errorHandler } from "../src/middleware/errorHandler";
import { jobRouter } from "../src/modules/jobs/routes";

const servers: Server[] = [];
let storedJob: Record<string, unknown>;

beforeEach(() => {
  storedJob = {
    id: "job-1",
    userId: "user-1",
    title: "Senior Accountant",
    company: "Lotus Bank",
    archivedAt: null,
    applicationStatus: "SAVED",
    appliedAt: null,
    followUpAt: null,
    applicationNotes: null,
    sentResumeId: null,
    sentResumeVersionId: null
  };
  mocks.jobDescription.findFirst.mockImplementation(async () => storedJob);
  mocks.jobDescription.update.mockImplementation(async ({ data }) => ({ ...storedJob, ...data }));
  mocks.applicationEvent.create.mockImplementation(async ({ data }) => ({ id: "event-1", ...data }));
  mocks.analysis.findMany.mockResolvedValue([]);
});

afterEach(async () => {
  vi.clearAllMocks();
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  })));
});

async function startServer() {
  const app = express();
  app.use(express.json());
  app.use("/v1/jobs", jobRouter);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  servers.push(server);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/jobs`;
}

async function patchApplication(body: unknown) {
  return fetch(`${await startServer()}/job-1/application`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
}

const updateData = () => mocks.jobDescription.update.mock.calls[0][0].data;

describe("updating a job application", () => {
  it("records a stage change in the timeline and sets the applied date", async () => {
    const response = await patchApplication({ status: "APPLIED" });

    expect(response.status).toBe(200);
    expect(updateData().applicationStatus).toBe("APPLIED");
    expect(updateData().statusChangedAt).toBeInstanceOf(Date);
    expect((updateData().appliedAt as Date).toISOString()).toBe(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
    expect(mocks.applicationEvent.create).toHaveBeenCalledWith({
      data: { userId: "user-1", jobDescriptionId: "job-1", fromStatus: "SAVED", toStatus: "APPLIED" }
    });
  });

  it("keeps a given applied date and does not record an event when the stage is unchanged", async () => {
    await patchApplication({ status: "APPLIED", appliedAt: "2026-11-20" });
    expect((updateData().appliedAt as Date).toISOString()).toBe("2026-11-20T00:00:00.000Z");

    vi.clearAllMocks();
    storedJob = { ...storedJob, applicationStatus: "APPLIED" };
    const response = await patchApplication({ status: "APPLIED", followUpAt: "2026-12-10" });
    expect(response.status).toBe(200);
    expect(updateData().applicationStatus).toBeUndefined();
    expect(mocks.applicationEvent.create).not.toHaveBeenCalled();
  });

  it("clears the follow-up date and notes when sent null, and trims notes", async () => {
    await patchApplication({ followUpAt: null, notes: null });
    expect(updateData()).toEqual({ followUpAt: null, applicationNotes: null });

    vi.clearAllMocks();
    await patchApplication({ notes: "  Interview with Daw Hla on Friday  " });
    expect(updateData()).toEqual({ applicationNotes: "Interview with Daw Hla on Friday" });
  });

  it("records the exact version of the resume that was sent", async () => {
    const builderResume = { id: "builder-1", userId: "user-1", sourceType: "BUILDER", archivedAt: null };
    mocks.resume.findFirst.mockResolvedValue(builderResume);
    mocks.snapshotVersion.mockResolvedValue({ id: "version-3" });

    const response = await patchApplication({ sentResumeId: "builder-1" });

    expect(response.status).toBe(200);
    expect(mocks.resume.findFirst).toHaveBeenCalledWith({ where: { id: "builder-1", userId: "user-1", archivedAt: null } });
    expect(mocks.snapshotVersion).toHaveBeenCalledWith(builderResume, "Sent to Senior Accountant at Lotus Bank", "user-1");
    expect(updateData()).toEqual({ sentResumeId: "builder-1", sentResumeVersionId: "version-3" });
  });

  it("rejects another user's resume and clears the resume when sent null", async () => {
    mocks.resume.findFirst.mockResolvedValue(null);
    expect((await patchApplication({ sentResumeId: "someone-elses" })).status).toBe(404);
    expect(mocks.jobDescription.update).not.toHaveBeenCalled();

    await patchApplication({ sentResumeId: null });
    expect(updateData()).toEqual({ sentResumeId: null, sentResumeVersionId: null });
  });

  it("rejects unknown stages, impossible dates, long notes, empty requests, and removed jobs", async () => {
    expect((await patchApplication({ status: "HIRED" })).status).toBe(400);
    expect((await patchApplication({ followUpAt: "2026-02-31" })).status).toBe(400);
    expect((await patchApplication({ appliedAt: "10/12/2026" })).status).toBe(400);
    expect((await patchApplication({ notes: "x".repeat(5001) })).status).toBe(400);
    expect((await patchApplication({})).status).toBe(400);

    storedJob = { ...storedJob, archivedAt: new Date() };
    expect((await patchApplication({ status: "APPLIED" })).status).toBe(404);
    expect(mocks.jobDescription.update).not.toHaveBeenCalled();
  });
});

describe("listing and viewing applications", () => {
  it("includes the application, the resume sent, and the best check for each job", async () => {
    mocks.jobDescription.findMany.mockResolvedValue([{ ...storedJob, id: "job-1" }, { ...storedJob, id: "job-2" }]);
    mocks.analysis.findMany.mockResolvedValue([{ id: "analysis-9", jobDescriptionId: "job-1", overallScore: 70 }]);

    const body = await (await fetch(await startServer())).json();

    expect(mocks.jobDescription.findMany).toHaveBeenCalledWith(expect.objectContaining({
      include: {
        sentResume: { select: { id: true, name: true, sourceType: true } },
        sentResumeVersion: { select: { versionNumber: true, label: true } },
        coverLetter: { select: { id: true, updatedAt: true } }
      }
    }));
    expect(mocks.analysis.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: "user-1", jobDescriptionId: { in: ["job-1", "job-2"] }, status: "COMPLETED", overallScore: { not: null } },
      distinct: ["jobDescriptionId"]
    }));
    expect(body.data.map((job: { bestCheck: unknown }) => job.bestCheck)).toEqual([{ analysisId: "analysis-9", score: 70 }, null]);
  });

  it("returns the stage timeline newest first with a job", async () => {
    mocks.jobDescription.findUniqueOrThrow.mockResolvedValue(storedJob);
    mocks.applicationEvent.findMany.mockResolvedValue([{ id: "event-2", toStatus: "INTERVIEW" }, { id: "event-1", toStatus: "APPLIED" }]);

    const body = await (await fetch(`${await startServer()}/job-1`)).json();

    expect(mocks.applicationEvent.findMany).toHaveBeenCalledWith({ where: { jobDescriptionId: "job-1" }, orderBy: { createdAt: "desc" }, take: 50 });
    expect(body.events.map((event: { id: string }) => event.id)).toEqual(["event-2", "event-1"]);
    expect(body.job.bestCheck).toBeNull();
  });
});
