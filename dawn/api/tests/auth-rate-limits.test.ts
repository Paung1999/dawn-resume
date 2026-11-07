import type { AddressInfo } from "node:net";
import express from "express";
import type { Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { errorHandler } from "../src/middleware/errorHandler";
import { requestId } from "../src/middleware/requestId";
import { authRouter } from "../src/modules/auth/routes";

const servers: Server[] = [];

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  })));
});

async function startAuthServer() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json());
  app.use(requestId);
  app.use("/v1/auth", authRouter);
  app.use(errorHandler);

  const server = app.listen(0, "127.0.0.1");
  servers.push(server);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address() as AddressInfo;
  return `http://127.0.0.1:${address.port}/v1/auth`;
}

async function postLogin(baseUrl: string, email: string, ip: string) {
  return fetch(`${baseUrl}/login`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": ip
    },
    body: JSON.stringify({ email, password: "x" })
  });
}

describe("auth route rate limits", () => {
  it("limits login attempts by IP and preserves the error response shape", async () => {
    const baseUrl = await startAuthServer();
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const response = await postLogin(baseUrl, `ip-${attempt}@example.com`, "198.51.100.20");
      expect(response.status).toBe(400);
    }

    const limited = await postLogin(baseUrl, "another@example.com", "198.51.100.20");
    expect(limited.status).toBe(429);
    expect(limited.headers.get("ratelimit-limit")).toBe("10");
    expect(limited.headers.get("x-ratelimit-limit")).toBeNull();
    expect(await limited.json()).toMatchObject({
      error: {
        code: "LOGIN_RATE_LIMITED",
        message: "Too many login attempts. Please try again later."
      }
    });
  });

  it("limits login attempts by normalized account across IP addresses", async () => {
    const baseUrl = await startAuthServer();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await postLogin(baseUrl, "Account@example.com", `203.0.113.${attempt + 1}`);
      expect(response.status).toBe(400);
    }

    const limited = await postLogin(baseUrl, "account@EXAMPLE.COM", "203.0.113.6");
    expect(limited.status).toBe(429);
    expect(await limited.json()).toMatchObject({
      error: {
        code: "LOGIN_RATE_LIMITED",
        message: "Too many login attempts for this account. Please try again later."
      }
    });
  });
});
