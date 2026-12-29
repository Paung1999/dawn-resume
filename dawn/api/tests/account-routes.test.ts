import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import bcrypt from "bcryptjs";
import express from "express";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), update: vi.fn(), delete: vi.fn() },
  userPreference: { upsert: vi.fn() },
  refreshToken: { updateMany: vi.fn() },
  passwordResetToken: { deleteMany: vi.fn() },
  auditEvent: { create: vi.fn() },
  resumeFile: { findMany: vi.fn() },
  transaction: vi.fn((operations: Promise<unknown>[]) => Promise.all(operations)),
  removeUpload: vi.fn(),
  removeUserUploads: vi.fn()
}));

vi.mock("../src/db", () => ({
  prisma: {
    user: mocks.user,
    userPreference: mocks.userPreference,
    refreshToken: mocks.refreshToken,
    passwordResetToken: mocks.passwordResetToken,
    auditEvent: mocks.auditEvent,
    resumeFile: mocks.resumeFile,
    $transaction: mocks.transaction
  }
}));
vi.mock("../src/services/storage/localStorage", () => ({
  removeUpload: mocks.removeUpload,
  removeUserUploads: mocks.removeUserUploads
}));

import { errorHandler } from "../src/middleware/errorHandler";
import { authRouter } from "../src/modules/auth/routes";
import { REFRESH_COOKIE_NAME } from "../src/security/csrf";
import { hashToken, issueAccessToken } from "../src/services/token";

const servers: Server[] = [];
let storedUser: Record<string, unknown>;
let passwordHash: string;

beforeAll(async () => {
  // A low-cost hash keeps each password check fast. The app's cost of 12 takes over a second per check in pure-JS
  // bcrypt, so the rate-limit test (five wrong passwords, then a sixth) ran past the 5-second test timeout.
  // bcrypt reads the cost from the hash itself, so the routes check this one exactly as they would a real one.
  passwordHash = await bcrypt.hash("old-password-1", 4);
});

beforeEach(() => {
  storedUser = { id: "user-1", email: "mya@example.com", name: "Mya", role: "USER", createdAt: new Date("2026-01-01"), deletedAt: null, passwordHash };
  mocks.user.findUnique.mockImplementation(async () => storedUser);
  mocks.user.update.mockImplementation(async ({ data }) => ({ ...storedUser, ...data }));
  mocks.userPreference.upsert.mockImplementation(async ({ update }) => ({ targetRole: null, experienceLevel: null, industry: null, ...update }));
  mocks.resumeFile.findMany.mockResolvedValue([]);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(async () => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  })));
});

async function startServer() {
  const app = express();
  app.use(express.json());
  app.use("/v1/auth", authRouter);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  servers.push(server);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/auth`;
}

function call(baseUrl: string, method: string, path: string, body?: unknown, options: { userId?: string; cookie?: string } = {}) {
  return fetch(baseUrl + path, {
    method,
    headers: {
      authorization: `Bearer ${issueAccessToken(options.userId ?? "user-1")}`,
      "content-type": "application/json",
      ...(options.cookie ? { cookie: options.cookie } : {})
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
}

describe("profile and career preferences", () => {
  it("returns preferences with the current user", async () => {
    storedUser = { ...storedUser, preferences: { targetRole: "Senior Accountant", experienceLevel: "Senior", industry: null } };
    const body = await (await call(await startServer(), "GET", "/me")).json();

    expect(body.user).toMatchObject({ name: "Mya", preferences: { targetRole: "Senior Accountant", experienceLevel: "Senior", industry: null } });
    expect(body.user.passwordHash).toBeUndefined();
  });

  it("updates the name and preferences, clearing a field sent as an empty string", async () => {
    const response = await call(await startServer(), "PATCH", "/me", {
      name: "  Mya Thandar ",
      preferences: { targetRole: "Senior Accountant", industry: "  " }
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(mocks.user.update).toHaveBeenCalledWith({ where: { id: "user-1" }, data: { name: "Mya Thandar" } });
    expect(mocks.userPreference.upsert).toHaveBeenCalledWith({
      where: { userId: "user-1" },
      create: { userId: "user-1", targetRole: "Senior Accountant", industry: null },
      update: { targetRole: "Senior Accountant", industry: null }
    });
    expect(body.user).toMatchObject({ name: "Mya Thandar", preferences: { targetRole: "Senior Accountant", industry: null } });
    expect(mocks.auditEvent.create.mock.calls[0][0].data).toMatchObject({ action: "account.updated", metadataJson: { fields: ["name", "targetRole", "industry"] } });
  });

  it("rejects a name that is too long or empty, and empty requests", async () => {
    const baseUrl = await startServer();
    expect((await call(baseUrl, "PATCH", "/me", { name: "x".repeat(200) })).status).toBe(400);
    expect((await call(baseUrl, "PATCH", "/me", { name: "   " })).status).toBe(400);
    expect((await call(baseUrl, "PATCH", "/me", {})).status).toBe(400);
    expect(mocks.user.update).not.toHaveBeenCalled();
  });
});

describe("changing the password", () => {
  it("rejects a wrong current password without changing anything", async () => {
    const response = await call(await startServer(), "POST", "/password", { currentPassword: "wrong-password", newPassword: "new-password-2" });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: "CURRENT_PASSWORD_INCORRECT" } });
    expect(mocks.user.update).not.toHaveBeenCalled();
    expect(mocks.refreshToken.updateMany).not.toHaveBeenCalled();
  });

  it("rejects reusing the current password", async () => {
    const response = await call(await startServer(), "POST", "/password", { currentPassword: "old-password-1", newPassword: "old-password-1" });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: "PASSWORD_UNCHANGED" } });
  });

  it("saves the new password and signs out every other session", async () => {
    const response = await call(await startServer(), "POST", "/password",
      { currentPassword: "old-password-1", newPassword: "new-password-2" },
      { cookie: `${REFRESH_COOKIE_NAME}=this-session-token` });

    expect(response.status).toBe(204);
    const saved = mocks.user.update.mock.calls[0][0].data.passwordHash as string;
    expect(saved).not.toBe(passwordHash);
    expect(saved.startsWith("$2")).toBe(true);
    expect(mocks.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId: "user-1", revokedAt: null, tokenHash: { not: hashToken("this-session-token") } },
      data: { revokedAt: expect.any(Date) }
    });
    expect(mocks.passwordResetToken.deleteMany).toHaveBeenCalledWith({ where: { userId: "user-1" } });
    expect(mocks.auditEvent.create.mock.calls[0][0].data).toMatchObject({ action: "account.password_changed" });
  });

  it("limits password attempts per user", async () => {
    const baseUrl = await startServer();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await call(baseUrl, "POST", "/password", { currentPassword: "wrong", newPassword: "new-password-2" }, { userId: "guessing-user" })).status).toBe(400);
    }
    const limited = await call(baseUrl, "POST", "/password", { currentPassword: "wrong", newPassword: "new-password-2" }, { userId: "guessing-user" });

    expect(limited.status).toBe(429);
    expect(await limited.json()).toMatchObject({ error: { code: "PASSWORD_CHANGE_RATE_LIMITED" } });
  });
});

describe("deleting the account", () => {
  it("needs the right password and the word DELETE", async () => {
    const baseUrl = await startServer();

    const wrongPassword = await call(baseUrl, "DELETE", "/me", { password: "wrong-password", confirmation: "DELETE" });
    expect(wrongPassword.status).toBe(400);
    expect(await wrongPassword.json()).toMatchObject({ error: { code: "PASSWORD_INCORRECT" } });

    expect((await call(baseUrl, "DELETE", "/me", { password: "old-password-1", confirmation: "delete" })).status).toBe(400);
    expect((await call(baseUrl, "DELETE", "/me", { password: "old-password-1" })).status).toBe(400);
    expect(mocks.user.delete).not.toHaveBeenCalled();
  });

  it("deletes the user and their uploaded files, then clears the session cookie", async () => {
    mocks.resumeFile.findMany.mockResolvedValue([{ storageKey: "user-1/a.pdf" }, { storageKey: "user-1/b.docx" }]);
    const response = await call(await startServer(), "DELETE", "/me", { password: "old-password-1", confirmation: "DELETE" });

    expect(response.status).toBe(204);
    expect(mocks.resumeFile.findMany).toHaveBeenCalledWith({ where: { resume: { userId: "user-1" } }, select: { storageKey: true } });
    expect(mocks.user.delete).toHaveBeenCalledWith({ where: { id: "user-1" } });
    expect(mocks.removeUpload.mock.calls.map(([key]) => key)).toEqual(["user-1/a.pdf", "user-1/b.docx"]);
    expect(mocks.removeUserUploads).toHaveBeenCalledWith("user-1");
    expect(response.headers.get("set-cookie")).toContain(`${REFRESH_COOKIE_NAME}=;`);
  });

  it("still reports success when removing a file fails, because the account is already gone", async () => {
    mocks.resumeFile.findMany.mockResolvedValue([{ storageKey: "user-1/a.pdf" }]);
    mocks.removeUpload.mockRejectedValue(new Error("disk busy"));
    const response = await call(await startServer(), "DELETE", "/me", { password: "old-password-1", confirmation: "DELETE" });

    expect(response.status).toBe(204);
    expect(console.error).toHaveBeenCalledWith(expect.objectContaining({ event: "account_delete_file_cleanup_failed", failed: 1 }));
  });
});
