import type { AddressInfo } from "node:net";
import express from "express";
import type { Server } from "node:http";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { blankResumeContent, defaultResumeLayout } from "../src/modules/resumeBuilder/schema";

const mockDb = vi.hoisted(() => ({
  resume: {
    findFirst: vi.fn(),
    updateManyAndReturn: vi.fn()
  }
}));

vi.mock("../src/db", () => ({
  prisma: {
    resume: mockDb.resume
  }
}));

vi.mock("../src/middleware/auth", () => ({
  authenticate: (req: { userId?: string }, _res: object, next: () => void) => {
    req.userId = "user-1";
    next();
  }
}));

import { errorHandler } from "../src/middleware/errorHandler";
import { requestId } from "../src/middleware/requestId";
import { resumeBuilderRouter } from "../src/modules/resumeBuilder/routes";

const servers: Server[] = [];
const initialUpdatedAt = new Date("2026-01-01T00:00:00.000Z");
let storedResume: Record<string, unknown>;
let releaseReads!: () => void;
let bothReads: Promise<void>;
let readCount: number;

beforeEach(() => {
  storedResume = {
    id: "resume-1",
    userId: "user-1",
    name: "Draft",
    sourceType: "BUILDER",
    contentJson: blankResumeContent,
    layoutJson: defaultResumeLayout,
    resumeHealthCacheJson: null,
    plainText: "",
    status: "DRAFT",
    createdAt: initialUpdatedAt,
    updatedAt: initialUpdatedAt,
    archivedAt: null
  };
  readCount = 0;
  bothReads = new Promise<void>((resolve) => {
    releaseReads = resolve;
  });

  mockDb.resume.findFirst.mockImplementation(async () => {
    const snapshot = { ...storedResume };
    readCount += 1;
    if (readCount === 2) releaseReads();
    await bothReads;
    return snapshot;
  });
  mockDb.resume.updateManyAndReturn.mockImplementation(async (args) => {
    const where = args.where as { updatedAt: Date };
    if (where.updatedAt.getTime() !== (storedResume.updatedAt as Date).getTime()) return [];

    storedResume = {
      ...storedResume,
      ...(args.data as Record<string, unknown>),
      updatedAt: new Date((storedResume.updatedAt as Date).getTime() + 1000)
    };
    return [{ ...storedResume }];
  });
});

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  })));
  vi.clearAllMocks();
});

async function startResumeServer() {
  const app = express();
  app.use(express.json());
  app.use(requestId);
  app.use("/v1/resumes", resumeBuilderRouter);
  app.use(errorHandler);

  const server = app.listen(0, "127.0.0.1");
  servers.push(server);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address() as AddressInfo;
  return `http://127.0.0.1:${address.port}/v1/resumes`;
}

describe("resume builder concurrent saves", () => {
  it("returns 409 when another save wins the conditional timestamp update", async () => {
    const baseUrl = await startResumeServer();
    const expectedUpdatedAt = initialUpdatedAt.toISOString();

    const responses = await Promise.all(["First save", "Second save"].map((name) => fetch(`${baseUrl}/resume-1`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, expectedUpdatedAt })
    })));
    const bodies = await Promise.all(responses.map((response) => response.json()));

    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    expect(bodies).toContainEqual(expect.objectContaining({
      error: expect.objectContaining({ code: "RESUME_EDIT_CONFLICT" })
    }));
    expect(mockDb.resume.findFirst).toHaveBeenCalledTimes(2);
    expect(mockDb.resume.updateManyAndReturn).toHaveBeenCalledTimes(2);
    expect(mockDb.resume.updateManyAndReturn).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        id: "resume-1",
        userId: "user-1",
        updatedAt: initialUpdatedAt
      }
    }));
  });
});
