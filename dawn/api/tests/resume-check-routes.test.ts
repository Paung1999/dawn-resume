import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import express from "express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const resumeVersion = { findFirst: vi.fn(), create: vi.fn() };
  return {
    resume: { findFirst: vi.fn() },
    resumeVersion,
    resumeCheck: { create: vi.fn(), findMany: vi.fn(), findFirst: vi.fn() },
    transaction: vi.fn((callback: (tx: unknown) => unknown) => callback({ resumeVersion })),
    processResumeCheck: vi.fn()
  };
});

vi.mock("../src/db", () => ({
  prisma: {
    resume: mocks.resume,
    resumeVersion: mocks.resumeVersion,
    resumeCheck: mocks.resumeCheck,
    $transaction: mocks.transaction
  }
}));
vi.mock("../src/middleware/auth", () => ({
  authenticate: (req: { userId?: string }, _res: object, next: () => void) => {
    req.userId = "user-1";
    next();
  }
}));
vi.mock("../src/modules/aiWork/limits", () => ({
  assertAiDailyQuota: vi.fn(),
  recordAiUsage: vi.fn(),
  MAX_AI_WORK_ATTEMPTS: 3,
  reserveAiWork: () => ({ start: (run: () => unknown) => run(), cancel: vi.fn() }),
  runMeteredAiCall: (_userId: string, _usage: unknown, call: () => unknown) => call()
}));
vi.mock("../src/modules/resumeChecks/service", () => ({ processResumeCheck: mocks.processResumeCheck }));

import { errorHandler } from "../src/middleware/errorHandler";
import { requestId } from "../src/middleware/requestId";
import { resumeCheckRouter } from "../src/modules/resumeChecks/routes";

const servers: Server[] = [];
const builderResume = {
  id: "builder-1",
  userId: "user-1",
  sourceType: "BUILDER",
  contentJson: { contact: { name: "Mya" } },
  layoutJson: { templateKey: "classic" },
  plainText: "Mya\nSkills: SQL, Excel"
};

beforeEach(() => {
  mocks.resumeCheck.create.mockImplementation(async ({ data }) => ({ id: "check-1", ...data }));
});

afterEach(async () => {
  vi.resetAllMocks();
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  })));
});

async function startServer() {
  const app = express();
  app.use(express.json());
  app.use(requestId);
  app.use("/v1/resume-checks", resumeCheckRouter);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  servers.push(server);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/resume-checks`;
}

describe("one report", () => {
  const plainText = "EXPERIENCE\n• Built the query planner behind the analytics API";

  it("adds the lines that show no result, from the checked version", async () => {
    mocks.resumeCheck.findFirst.mockResolvedValue({ id: "check-1", status: "COMPLETED", resumeVersion: { plainText } });
    const { resumeCheck } = await (await fetch(`${await startServer()}/check-1`)).json() as { resumeCheck: { linesWithoutResult: Array<{ start: number; end: number }> } };

    expect(resumeCheck.linesWithoutResult.map(({ start, end }) => plainText.slice(start, end))).toEqual(["Built the query planner behind the analytics API"]);
    expect(mocks.resumeCheck.findFirst.mock.calls[0][0].where).toEqual({ id: "check-1", userId: "user-1" });
  });

  it("adds none while the check is running", async () => {
    mocks.resumeCheck.findFirst.mockResolvedValue({ id: "check-1", status: "PROCESSING", resumeVersion: { plainText } });
    expect(await (await fetch(`${await startServer()}/check-1`)).json()).toMatchObject({ resumeCheck: { linesWithoutResult: [] } });
  });
});

const createCheck = async (body: unknown) => fetch(await startServer(), {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body)
});

describe("resume checks without a job", () => {
  it("saves a version of a changed Builder draft and checks that version", async () => {
    mocks.resume.findFirst.mockResolvedValue(builderResume);
    mocks.resumeVersion.findFirst
      .mockResolvedValueOnce({ id: "version-1", versionNumber: 1, plainText: "Mya\nSkills: Excel" })
      .mockResolvedValueOnce({ versionNumber: 1 });
    mocks.resumeVersion.create.mockImplementation(async ({ data }) => ({ id: "version-2", ...data }));

    const response = await createCheck({ resumeId: "builder-1" });

    expect(response.status).toBe(202);
    expect(mocks.resume.findFirst).toHaveBeenCalledWith({ where: { id: "builder-1", userId: "user-1", archivedAt: null } });
    expect(mocks.resumeVersion.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ resumeId: "builder-1", versionNumber: 2, label: "Checked without a job", plainText: builderResume.plainText })
    });
    expect(mocks.resumeCheck.create.mock.calls[0][0].data.resumeVersionId).toBe("version-2");
    expect(mocks.processResumeCheck).toHaveBeenCalledWith("check-1");
  });

  it("checks uploaded resumes as uploaded, without saving a new version", async () => {
    mocks.resume.findFirst.mockResolvedValue({ ...builderResume, id: "upload-1", sourceType: "IMPORTED", plainText: "different" });
    mocks.resumeVersion.findFirst.mockResolvedValue({ id: "upload-version-1", versionNumber: 1, plainText: "Mya" });

    const response = await createCheck({ resumeId: "upload-1" });

    expect(response.status).toBe(202);
    expect(mocks.resumeVersion.create).not.toHaveBeenCalled();
    expect(mocks.resumeCheck.create.mock.calls[0][0].data.resumeVersionId).toBe("upload-version-1");
  });

  it("rejects another user's resume and empty Builder drafts", async () => {
    mocks.resume.findFirst.mockResolvedValueOnce(null);
    expect((await createCheck({ resumeId: "someone-else" })).status).toBe(404);

    mocks.resume.findFirst.mockResolvedValueOnce({ ...builderResume, plainText: "  " });
    const empty = await createCheck({ resumeId: "builder-1" });
    expect(empty.status).toBe(400);
    expect(await empty.json()).toMatchObject({ error: { code: "RESUME_EMPTY" } });
    expect(mocks.resumeCheck.create).not.toHaveBeenCalled();
  });
});
