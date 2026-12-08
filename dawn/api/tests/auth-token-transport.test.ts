import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import bcrypt from "bcryptjs";
import express from "express";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const mockDb = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), update: vi.fn() },
  refreshToken: { updateMany: vi.fn(), create: vi.fn() },
  auditEvent: { create: vi.fn() },
  transaction: vi.fn()
}));

vi.mock("../src/db", () => ({
  prisma: {
    user: mockDb.user,
    refreshToken: mockDb.refreshToken,
    auditEvent: mockDb.auditEvent,
    $transaction: mockDb.transaction
  }
}));

import { errorHandler } from "../src/middleware/errorHandler";
import { authRouter } from "../src/modules/auth/routes";
import { hashToken, issueAccessToken, issueRefreshToken } from "../src/services/token";

const TOKEN_HEADERS = { "content-type": "application/json", "x-auth-transport": "token" };
let passwordHash: string;
let server: Server | undefined;

beforeAll(async () => {
  passwordHash = await bcrypt.hash("old-password-1", 4);
});

afterEach(async () => {
  if (server) {
    await new Promise<void>((resolve, reject) => server!.close((error) => error ? reject(error) : resolve()));
    server = undefined;
  }
  vi.resetAllMocks();
});

async function startServer() {
  const app = express();
  app.use(express.json());
  app.use("/v1/auth", authRouter);
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server!.once("listening", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/auth`;
}

describe("token transport for native apps", () => {
  it("returns the refresh token in the body on login, sets no cookie, and records the device name", async () => {
    mockDb.user.findUnique.mockResolvedValue({
      id: "user-1", email: "mya@example.com", name: "Mya", role: "USER", createdAt: new Date(), deletedAt: null, passwordHash
    });
    mockDb.refreshToken.create.mockResolvedValue({});

    const response = await fetch(`${await startServer()}/login`, {
      method: "POST",
      headers: { ...TOKEN_HEADERS, "x-device-name": "Mya's iPhone" },
      body: JSON.stringify({ email: "mya@example.com", password: "old-password-1" })
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(await response.json()).toEqual({
      user: expect.objectContaining({ id: "user-1" }),
      accessToken: expect.any(String),
      refreshToken: expect.any(String)
    });
    expect(mockDb.refreshToken.create.mock.calls[0][0].data.deviceName).toBe("Mya's iPhone");
  });

  it("rotates a body refresh token without CSRF or an Origin header", async () => {
    const refreshToken = issueRefreshToken("user-1");
    mockDb.transaction.mockImplementation(async (operation) => operation({ refreshToken: mockDb.refreshToken }));
    mockDb.refreshToken.updateMany.mockResolvedValue({ count: 1 });
    mockDb.refreshToken.create.mockResolvedValue({});

    const response = await fetch(`${await startServer()}/refresh`, {
      method: "POST",
      headers: TOKEN_HEADERS,
      body: JSON.stringify({ refreshToken })
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toBeNull();
    const body = await response.json() as { accessToken: string; refreshToken: string };
    expect(body).toEqual({ accessToken: expect.any(String), refreshToken: expect.any(String) });
    expect(body.refreshToken).not.toBe(refreshToken);
    expect(mockDb.refreshToken.updateMany.mock.calls[0][0].where.tokenHash).toBe(hashToken(refreshToken));
  });

  it("rejects a token-mode refresh with no token in the body", async () => {
    const response = await fetch(`${await startServer()}/refresh`, {
      method: "POST",
      headers: TOKEN_HEADERS,
      body: JSON.stringify({})
    });

    expect(response.status).toBe(401);
    expect(mockDb.transaction).not.toHaveBeenCalled();
  });

  it("revokes the body refresh token on logout without touching cookies", async () => {
    const refreshToken = issueRefreshToken("user-1");
    mockDb.refreshToken.updateMany.mockResolvedValue({ count: 1 });

    const response = await fetch(`${await startServer()}/logout`, {
      method: "POST",
      headers: TOKEN_HEADERS,
      body: JSON.stringify({ refreshToken })
    });

    expect(response.status).toBe(204);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(mockDb.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { tokenHash: hashToken(refreshToken), revokedAt: null },
      data: { revokedAt: expect.any(Date) }
    });
  });

  it("keeps the app's own session when it changes the password", async () => {
    mockDb.user.findUnique.mockResolvedValue({
      id: "user-1", email: "mya@example.com", name: "Mya", role: "USER", createdAt: new Date(), deletedAt: null, passwordHash
    });
    mockDb.transaction.mockResolvedValue([]);

    const response = await fetch(`${await startServer()}/password`, {
      method: "POST",
      headers: {
        ...TOKEN_HEADERS,
        authorization: `Bearer ${issueAccessToken("user-1")}`,
        "x-refresh-token": "this-device-token"
      },
      body: JSON.stringify({ currentPassword: "old-password-1", newPassword: "new-password-2" })
    });

    expect(response.status).toBe(204);
    expect(mockDb.refreshToken.updateMany.mock.calls[0][0].where.tokenHash).toEqual({ not: hashToken("this-device-token") });
  });
});
