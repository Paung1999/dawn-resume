import type { AddressInfo } from "node:net";
import express from "express";
import type { Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { errorHandler } from "../src/middleware/errorHandler";
import { issueAccessToken } from "../src/services/token";
import { resumeSourceRouter } from "../src/modules/resumeSources/routes";

const servers: Server[] = [];

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  })));
});

async function startResumeSourceServer() {
  const app = express();
  app.set("trust proxy", 1);
  app.use("/v1/resume-sources", resumeSourceRouter);
  app.use(errorHandler);

  const server = app.listen(0, "127.0.0.1");
  servers.push(server);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address() as AddressInfo;
  return `http://127.0.0.1:${address.port}/v1/resume-sources`;
}

describe("resume source upload limits", () => {
  it("limits uploads per authenticated user regardless of IP", async () => {
    const baseUrl = await startResumeSourceServer();
    const token = issueAccessToken("upload-rate-user");

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const response = await fetch(`${baseUrl}/uploads`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "x-forwarded-for": `203.0.113.${attempt + 1}`
        }
      });
      expect(response.status).toBe(400);
    }

    const limited = await fetch(`${baseUrl}/uploads`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "x-forwarded-for": "203.0.113.11"
      }
    });
    expect(limited.status).toBe(429);
    expect(limited.headers.get("ratelimit-limit")).toBe("10");
    expect(await limited.json()).toMatchObject({
      error: {
        code: "RESUME_UPLOAD_RATE_LIMITED",
        message: "Too many resume uploads. Please try again later."
      }
    });
  });

  it("rejects requests that contain more than one file", async () => {
    const baseUrl = await startResumeSourceServer();
    const form = new FormData();
    form.append("file", new Blob(["first resume"]), "first.txt");
    form.append("file", new Blob(["second resume"]), "second.txt");

    const response = await fetch(`${baseUrl}/uploads`, {
      method: "POST",
      headers: { authorization: `Bearer ${issueAccessToken("multi-file-user")}` },
      body: form
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: { code: "RESUME_UPLOAD_INVALID" }
    });
  });
});
