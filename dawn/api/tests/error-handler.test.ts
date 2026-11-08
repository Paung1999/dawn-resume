import type { AddressInfo } from "node:net";
import express from "express";
import type { Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { errorHandler, notFoundHandler } from "../src/middleware/errorHandler";
import { requestId } from "../src/middleware/requestId";

const servers: Server[] = [];

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  })));
});

async function startErrorServer() {
  const app = express();
  app.use(requestId);
  app.use(express.json({ limit: 32 }));
  app.post("/body", (_req, res) => res.json({ ok: true }));
  app.get("/unexpected", (_req, _res, next) => next(new Error("internal failure details")));
  app.use(notFoundHandler);
  app.use(errorHandler);

  const server = app.listen(0, "127.0.0.1");
  servers.push(server);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address() as AddressInfo;
  return `http://127.0.0.1:${address.port}`;
}

describe("error handler", () => {
  it("returns the standard 404 response for unmatched routes", async () => {
    const baseUrl = await startErrorServer();
    const response = await fetch(`${baseUrl}/missing`);

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({
      error: {
        code: "NOT_FOUND",
        message: "The requested route was not found."
      }
    });
  });

  it("returns a safe 400 response for malformed JSON", async () => {
    const baseUrl = await startErrorServer();
    const response = await fetch(`${baseUrl}/body`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{ invalid json"
    });
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toMatchObject({
      error: {
        code: "INVALID_JSON",
        message: "The request body contains invalid JSON."
      }
    });
    expect(JSON.stringify(body)).not.toContain("invalid json");
  });

  it("returns a safe 413 response for oversized JSON", async () => {
    const baseUrl = await startErrorServer();
    const response = await fetch(`${baseUrl}/body`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ value: "a".repeat(100) })
    });
    const body = await response.json();

    expect(response.status).toBe(413);
    expect(body).toMatchObject({
      error: {
        code: "PAYLOAD_TOO_LARGE",
        message: "The request body is too large."
      }
    });
    expect(JSON.stringify(body)).not.toContain("a".repeat(100));
  });

  it("keeps unexpected errors as generic 500 responses", async () => {
    const baseUrl = await startErrorServer();
    const response = await fetch(`${baseUrl}/unexpected`);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body).toMatchObject({
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected error occurred."
      }
    });
    expect(JSON.stringify(body)).not.toContain("internal failure details");
  });
});
