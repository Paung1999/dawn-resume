import type { AddressInfo } from "node:net";
import express from "express";
import type { Server } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  resume: { findFirst: vi.fn(async () => null) },
  launch: vi.fn()
}));

vi.mock("../src/db", () => ({ prisma: { resume: mocks.resume } }));
vi.mock("puppeteer", () => ({ default: { launch: mocks.launch, executablePath: () => process.execPath } }));

import { errorHandler } from "../src/middleware/errorHandler";
import { issueAccessToken } from "../src/services/token";
import { resumeSourceRouter } from "../src/modules/resumeSources/routes";
import { resumeBuilderRouter } from "../src/modules/resumeBuilder/routes";
import { PDF_EXPORT_CONCURRENCY, PDF_EXPORT_MAX_QUEUE, renderBuilderResumePdf } from "../src/modules/resumeBuilder/pdf";

const servers: Server[] = [];

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  })));
  vi.clearAllMocks();
});

async function startServer() {
  const app = express();
  app.use(express.json());
  app.use("/v1/resume-sources", resumeSourceRouter);
  app.use("/v1/resumes", resumeBuilderRouter);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  servers.push(server);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

async function expectRateLimitAfter(limit: number, send: () => Promise<Response>, code: string) {
  for (let attempt = 0; attempt < limit; attempt += 1) {
    expect((await send()).status).toBe(404);
  }
  const limited = await send();
  expect(limited.status).toBe(429);
  expect(await limited.json()).toMatchObject({ error: { code } });
}

describe("expensive route limits", () => {
  it("rate-limits DOCX source previews per user", async () => {
    const baseUrl = await startServer();
    const authorization = `Bearer ${issueAccessToken("preview-rate-user")}`;
    await expectRateLimitAfter(
      60,
      () => fetch(`${baseUrl}/v1/resume-sources/resume-1/source-preview`, { headers: { authorization } }),
      "RESUME_PREVIEW_RATE_LIMITED"
    );
  });

  it("rate-limits PDF exports per user", async () => {
    const baseUrl = await startServer();
    const authorization = `Bearer ${issueAccessToken("pdf-rate-user")}`;
    await expectRateLimitAfter(
      10,
      () => fetch(`${baseUrl}/v1/resumes/resume-1/export/pdf`, { method: "POST", headers: { authorization } }),
      "PDF_EXPORT_RATE_LIMITED"
    );
  });

  it("caps concurrent Chromium launches and rejects work beyond the queue", async () => {
    const releases: Array<() => void> = [];
    mocks.launch.mockImplementation(async () => ({
      newPage: async () => ({
        emulateMediaType: async () => undefined,
        goto: () => new Promise<void>((resolve) => releases.push(resolve)),
        waitForSelector: async () => undefined,
        evaluate: async () => undefined,
        pdf: async () => new Uint8Array([1])
      }),
      close: async () => undefined
    }));

    const accepted = Array.from({ length: PDF_EXPORT_CONCURRENCY + PDF_EXPORT_MAX_QUEUE }, () =>
      renderBuilderResumePdf("http://127.0.0.1/print"));
    await vi.waitFor(() => expect(releases).toHaveLength(PDF_EXPORT_CONCURRENCY));

    await expect(renderBuilderResumePdf("http://127.0.0.1/print")).rejects.toMatchObject({
      statusCode: 503,
      code: "PDF_EXPORT_BUSY"
    });
    expect(mocks.launch).toHaveBeenCalledTimes(PDF_EXPORT_CONCURRENCY);

    while (releases.length > 0 || mocks.launch.mock.calls.length < accepted.length) {
      await vi.waitFor(() => expect(releases.length).toBeGreaterThan(0));
      releases.shift()!();
    }
    await expect(Promise.all(accepted)).resolves.toHaveLength(accepted.length);
  });
});
