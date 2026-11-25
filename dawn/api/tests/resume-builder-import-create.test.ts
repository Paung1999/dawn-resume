import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import express from "express";
import { afterEach, describe, expect, it, vi } from "vitest";

const mockDb = vi.hoisted(() => ({
  resume: { findFirst: vi.fn(), create: vi.fn() },
  analysis: { findFirst: vi.fn() }
}));

vi.mock("../src/db", () => ({ prisma: { resume: mockDb.resume, analysis: mockDb.analysis } }));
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

afterEach(async () => {
  vi.resetAllMocks();
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  })));
});

async function createResume(body: unknown) {
  const app = express();
  app.use(express.json());
  app.use(requestId);
  app.use("/v1/resumes", resumeBuilderRouter);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  servers.push(server);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  return fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/resumes`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
}

function echoCreatedResume() {
  mockDb.resume.create.mockImplementation(async ({ data }) => ({
    id: "builder-1",
    name: data.name,
    sourceType: data.sourceType,
    status: data.status,
    contentJson: data.contentJson,
    layoutJson: data.layoutJson,
    plainText: data.plainText,
    createdAt: new Date(),
    updatedAt: new Date(),
    archivedAt: null
  }));
}

describe("creating a Builder resume from an uploaded resume", () => {
  it("labels the first version with the upload it came from", async () => {
    mockDb.resume.findFirst.mockResolvedValue({ name: "mya-resume" });
    echoCreatedResume();

    const response = await createResume({
      name: "Mya (imported)",
      importedFromResumeId: "upload-1",
      content: { contact: { name: "Mya Thandar" }, experience: [{ id: "exp-1", title: "Accountant", bullets: ["Prepared payroll."] }] }
    });

    expect(response.status).toBe(201);
    expect(mockDb.resume.findFirst).toHaveBeenCalledWith({
      where: { id: "upload-1", userId: "user-1", sourceType: "IMPORTED", archivedAt: null },
      select: { name: true }
    });
    const data = mockDb.resume.create.mock.calls[0][0].data;
    expect(data.sourceType).toBe("BUILDER");
    expect(data.versions.create.label).toBe("Imported from mya-resume");
    expect((await response.json()).resume.content.experience[0].title).toBe("Accountant");
  });

  it("rejects an upload the user does not own", async () => {
    mockDb.resume.findFirst.mockResolvedValue(null);

    const response = await createResume({ name: "Stolen", importedFromResumeId: "someone-elses-upload" });

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ error: { code: "IMPORT_SOURCE_NOT_FOUND" } });
    expect(mockDb.resume.create).not.toHaveBeenCalled();
  });

  it("labels a tailored copy with the resume and job it came from", async () => {
    mockDb.analysis.findFirst.mockResolvedValue({ resume: { name: "Mya resume" }, jobDescription: { title: "Senior Accountant" } });
    echoCreatedResume();

    const response = await createResume({ name: "Mya resume — Senior Accountant", tailoredFromAnalysisId: "analysis-1" });

    expect(response.status).toBe(201);
    expect(mockDb.analysis.findFirst).toHaveBeenCalledWith({
      where: { id: "analysis-1", userId: "user-1", resume: { sourceType: "BUILDER" } },
      select: { resume: { select: { name: true } }, jobDescription: { select: { title: true } } }
    });
    expect(mockDb.resume.create.mock.calls[0][0].data.versions.create.label).toBe("Tailored from Mya resume for Senior Accountant");
  });

  it("rejects a job check the user does not own, and imports that are also tailored", async () => {
    mockDb.analysis.findFirst.mockResolvedValue(null);
    const notOwned = await createResume({ name: "Copy", tailoredFromAnalysisId: "someone-elses-check" });
    expect(notOwned.status).toBe(404);
    expect(await notOwned.json()).toMatchObject({ error: { code: "TAILOR_SOURCE_NOT_FOUND" } });

    const both = await createResume({ name: "Copy", tailoredFromAnalysisId: "analysis-1", importedFromResumeId: "upload-1" });
    expect(both.status).toBe(400);
    expect(mockDb.resume.create).not.toHaveBeenCalled();
  });

  it("keeps the usual label for resumes that were not imported", async () => {
    echoCreatedResume();

    const response = await createResume({ name: "Fresh draft" });

    expect(response.status).toBe(201);
    expect(mockDb.resume.findFirst).not.toHaveBeenCalled();
    expect(mockDb.resume.create.mock.calls[0][0].data.versions.create.label).toBe("Initial draft");
  });
});
