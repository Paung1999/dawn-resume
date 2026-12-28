import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { Prisma } from "@prisma/client";
import express from "express";
import jwt from "jsonwebtoken";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockDb = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  refreshToken: { updateMany: vi.fn(), create: vi.fn() },
  transaction: vi.fn()
}));

vi.mock("../src/db", () => ({
  prisma: {
    user: mockDb.user,
    refreshToken: mockDb.refreshToken,
    $transaction: mockDb.transaction
  }
}));

import { env } from "../src/config/env";
import { errorHandler } from "../src/middleware/errorHandler";
import { authRouter } from "../src/modules/auth/routes";
import { REFRESH_COOKIE_NAME } from "../src/security/csrf";
import { hashPassword } from "../src/services/password";
import { hashToken } from "../src/services/token";

const password = "correct-horse-battery-1";
const user = { id: "user-1", name: "Test User", passwordHash: "", deletedAt: null };
const rows = new Map<string, { revokedAt: Date | null; expiresAt: Date }>();
let server: Server;
let baseUrl: string;

beforeEach(async () => {
  // Freeze only the clock, so every token is issued within the same second.
  vi.useFakeTimers({ toFake: ["Date"] });
  rows.clear();
  user.passwordHash = await hashPassword(password);

  mockDb.user.findUnique.mockImplementation(async ({ where }) => ({ ...user, email: where.email }));
  mockDb.transaction.mockImplementation(async (operation) => operation({ refreshToken: mockDb.refreshToken }));
  // Enforce the unique constraint on RefreshToken.tokenHash, as the database does.
  mockDb.refreshToken.create.mockImplementation(async ({ data }) => {
    if (rows.has(data.tokenHash)) {
      throw new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "test",
        meta: { target: ["tokenHash"] }
      });
    }
    rows.set(data.tokenHash, { revokedAt: null, expiresAt: data.expiresAt });
    return data;
  });
  mockDb.refreshToken.updateMany.mockImplementation(async ({ where, data }) => {
    const row = rows.get(where.tokenHash);
    if (!row || row.revokedAt || row.expiresAt <= where.expiresAt.gt) return { count: 0 };
    row.revokedAt = data.revokedAt;
    return { count: 1 };
  });

  const app = express();
  app.use(express.json());
  app.use("/v1/auth", authRouter);
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/auth`;
});

afterEach(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
  vi.useRealTimers();
  vi.resetAllMocks();
});

// Login attempts are limited per account, so each test uses its own email.
function login(email: string) {
  return fetch(`${baseUrl}/login`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-auth-transport": "cookie" },
    body: JSON.stringify({ email, password })
  });
}

function refreshCookie(response: Response) {
  const match = response.headers.get("set-cookie")?.match(new RegExp(`${REFRESH_COOKIE_NAME}=([^;]+)`));
  if (!match) throw new Error("The response did not set a refresh cookie.");
  return match[1];
}

async function refresh(token: string) {
  const { csrfToken } = await (await fetch(`${baseUrl}/csrf`)).json() as { csrfToken: string };
  return fetch(`${baseUrl}/refresh`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: `${REFRESH_COOKIE_NAME}=${token}`,
      origin: env.CORS_ORIGIN.split(",")[0].trim(),
      "x-auth-transport": "cookie",
      "x-csrf-token": csrfToken
    },
    body: JSON.stringify({})
  });
}

describe("sessions created within the same second", () => {
  it("lets parallel logins for one account each create a session", async () => {
    const responses = await Promise.all([login("parallel@example.com"), login("parallel@example.com")]);

    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    expect(refreshCookie(responses[0])).not.toBe(refreshCookie(responses[1]));
    expect(rows.size).toBe(2);
  });

  it("allows refreshes right after login", async () => {
    const signedIn = await login("reload@example.com");
    expect(signedIn.status).toBe(200);

    const first = await refresh(refreshCookie(signedIn));
    expect(first.status).toBe(200);
    const second = await refresh(refreshCookie(first));
    expect(second.status).toBe(200);

    expect([...rows.values()].filter((row) => !row.revokedAt)).toHaveLength(1);
  });

  it("still accepts refresh tokens issued without a token id", async () => {
    const oldToken = jwt.sign({ sub: user.id, type: "refresh" }, env.JWT_REFRESH_SECRET, { expiresIn: "1d" });
    rows.set(hashToken(oldToken), { revokedAt: null, expiresAt: new Date(Date.now() + 86_400_000) });

    expect((await refresh(oldToken)).status).toBe(200);
  });
});
