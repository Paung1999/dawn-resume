import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import bcrypt from "bcryptjs";
import express from "express";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

type Row = { userId: string; tokenHash: string; expiresAt: Date };
type Where = { userId?: string; tokenHash?: string; expiresAt?: { gt?: Date; lte?: Date } };

const mocks = vi.hoisted(() => ({
  rows: [] as unknown[],
  user: { findUnique: vi.fn(), update: vi.fn() },
  refreshToken: { updateMany: vi.fn(), create: vi.fn() },
  passwordResetToken: { create: vi.fn(), findFirst: vi.fn(), deleteMany: vi.fn() },
  auditEvent: { create: vi.fn() },
  sendEmail: vi.fn(),
  canSendEmail: vi.fn()
}));

vi.mock("../src/db", () => {
  const prisma = { user: mocks.user, refreshToken: mocks.refreshToken, passwordResetToken: mocks.passwordResetToken, auditEvent: mocks.auditEvent };
  return { prisma: { ...prisma, $transaction: (run: (tx: typeof prisma) => Promise<unknown>) => run(prisma) } };
});
vi.mock("../src/services/email", () => ({ sendEmail: mocks.sendEmail, canSendEmail: mocks.canSendEmail }));

import { errorHandler } from "../src/middleware/errorHandler";
import { authRouter } from "../src/modules/auth/routes";

const rows = mocks.rows as Row[];
const matches = (row: Row, where: Where) => (where.userId === undefined || row.userId === where.userId)
  && (where.tokenHash === undefined || row.tokenHash === where.tokenHash)
  && (!where.expiresAt?.gt || row.expiresAt > where.expiresAt.gt)
  && (!where.expiresAt?.lte || row.expiresAt <= where.expiresAt.lte);

let server: Server;
let baseUrl: string;
let user: { id: string; email: string; name: string; role: string; createdAt: Date; deletedAt: Date | null; passwordHash: string };
let passwordHash: string;
let ip = 0;

beforeAll(async () => { passwordHash = await bcrypt.hash("old-password-1", 4); });

beforeEach(async () => {
  rows.length = 0;
  // The limits are kept in memory for the whole file, so each test uses its own account and address.
  ip += 1;
  user = { id: "user-1", email: `mya${ip}@example.com`, name: "Mya", role: "USER", createdAt: new Date(), deletedAt: null, passwordHash };
  mocks.canSendEmail.mockReturnValue(true);
  mocks.sendEmail.mockResolvedValue(undefined);
  mocks.user.findUnique.mockImplementation(async ({ where }) => where.email === user.email ? user : null);
  mocks.user.update.mockImplementation(async ({ data }) => Object.assign(user, data));
  mocks.passwordResetToken.create.mockImplementation(async ({ data }) => { rows.push(data); return data; });
  mocks.passwordResetToken.findFirst.mockImplementation(async ({ where }) => {
    const row = rows.find((item) => matches(item, where));
    return row ? { ...row, user } : null;
  });
  mocks.passwordResetToken.deleteMany.mockImplementation(async ({ where }) => {
    const keep = rows.filter((row) => !matches(row, where));
    const count = rows.length - keep.length;
    rows.splice(0, rows.length, ...keep);
    return { count };
  });
  vi.spyOn(console, "error").mockImplementation(() => undefined);

  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json(), express.Router().use("/v1/auth", authRouter), errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/auth`;
});

afterEach(async () => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
  await new Promise((resolve) => server.close(resolve));
});

function post(path: string, body: unknown, from = `198.51.100.${ip}`) {
  return fetch(baseUrl + path, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": from }, body: JSON.stringify(body) });
}

async function requestLink() {
  const sent = mocks.sendEmail.mock.calls.length;
  expect((await post("/password/forgot", { email: user.email })).status).toBe(202);
  await vi.waitFor(() => expect(mocks.sendEmail.mock.calls.length).toBe(sent + 1));
  return /#token=([\w-]+)/.exec(mocks.sendEmail.mock.calls[sent][0].text)![1];
}

describe("asking for a reset link", () => {
  it("emails the account's address a link that lasts 30 minutes, and stores only its hash", async () => {
    const token = await requestLink();

    expect(mocks.sendEmail.mock.calls[0][0]).toMatchObject({ to: user.email, subject: "Reset your dawn password" });
    expect(mocks.sendEmail.mock.calls[0][0].text).toContain(`http://localhost:5173/reset-password#token=${token}`);
    expect(token.length).toBeGreaterThanOrEqual(43);
    expect(JSON.stringify(rows)).not.toContain(token);
    const minutes = (rows[0].expiresAt.getTime() - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(29);
    expect(minutes).toBeLessThanOrEqual(30);
  });

  it("answers the same for unknown and deleted accounts, and sends nothing", async () => {
    const known = await post("/password/forgot", { email: `  ${user.email.toUpperCase()} ` });
    await vi.waitFor(() => expect(mocks.sendEmail).toHaveBeenCalledTimes(1));
    const unknown = await post("/password/forgot", { email: "nobody@example.com" });
    user.deletedAt = new Date();
    const deleted = await post("/password/forgot", { email: user.email });
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect([unknown.status, deleted.status]).toEqual([known.status, known.status]);
    const body = await known.text();
    expect(await unknown.text()).toBe(body);
    expect(await deleted.text()).toBe(body);
    expect(mocks.sendEmail).toHaveBeenCalledTimes(1);
  });

  it("does not reveal a failed email, and logs it without the address", async () => {
    mocks.sendEmail.mockRejectedValue(new Error("The email provider answered with status 500."));
    expect((await post("/password/forgot", { email: user.email })).status).toBe(202);

    await vi.waitFor(() => expect(console.error).toHaveBeenCalledWith(expect.objectContaining({ event: "password_reset_email_failed" })));
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(user.email);
  });

  it("says so for every address when email isn't set up", async () => {
    mocks.canSendEmail.mockReturnValue(false);
    for (const email of [user.email, `nobody${ip}@example.com`]) {
      const response = await post("/password/forgot", { email });
      expect(response.status).toBe(503);
      expect(await response.json()).toMatchObject({ error: { code: "EMAIL_UNAVAILABLE" } });
    }
  });

  it("limits requests for one address, however it is written and wherever they come from", async () => {
    const statuses = [];
    for (const [index, email] of [user.email, user.email.toUpperCase(), ` ${user.email}`, user.email].entries()) {
      statuses.push((await post("/password/forgot", { email }, `203.0.113.${index + 1}`)).status);
    }
    expect(statuses).toEqual([202, 202, 202, 429]);
  });
});

describe("choosing the new password", () => {
  it("saves it, signs out every device and stops every link for the account", async () => {
    const other = await requestLink();
    const token = await requestLink();
    expect((await post("/password/reset", { token, newPassword: "new-password-2" })).status).toBe(204);

    expect(await bcrypt.compare("new-password-2", user.passwordHash)).toBe(true);
    expect(mocks.refreshToken.updateMany).toHaveBeenCalledWith({ where: { userId: "user-1", revokedAt: null }, data: { revokedAt: expect.any(Date) } });
    expect(mocks.auditEvent.create.mock.calls[0][0].data).toMatchObject({ action: "account.password_reset" });
    for (const used of [token, other]) {
      const again = await post("/password/reset", { token: used, newPassword: "new-password-3" });
      expect(again.status).toBe(400);
      expect(await again.json()).toMatchObject({ error: { code: "INVALID_RESET_LINK" } });
    }
  });

  it("lets only one of two requests at once use the link", async () => {
    const token = await requestLink();
    const responses = await Promise.all(["new-password-2", "new-password-3"].map((newPassword) => post("/password/reset", { token, newPassword })));

    expect(responses.map((response) => response.status).sort()).toEqual([204, 400]);
    expect(mocks.user.update).toHaveBeenCalledTimes(1);
  });

  it("refuses expired and made-up links, and short passwords", async () => {
    const token = await requestLink();
    expect((await post("/password/reset", { token, newPassword: "short" })).status).toBe(400);
    expect((await post("/password/reset", { token: "made-up", newPassword: "new-password-2" })).status).toBe(400);
    rows[0].expiresAt = new Date(Date.now() - 1);
    expect((await post("/password/reset", { token, newPassword: "new-password-2" })).status).toBe(400);
    expect(mocks.user.update).not.toHaveBeenCalled();
  });

  it("lets someone locked out by wrong guesses sign in straight away", async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) expect((await post("/login", { email: user.email, password: "wrong-guess" })).status).toBe(401);
    expect((await post("/login", { email: user.email, password: "wrong-guess" })).status).toBe(429);

    const token = await requestLink();
    await post("/password/reset", { token, newPassword: "new-password-2" });
    expect((await post("/login", { email: user.email, password: "new-password-2" })).status).toBe(200);
  });

  it("limits attempts per address", async () => {
    for (let attempt = 0; attempt < 10; attempt += 1) expect((await post("/password/reset", { token: "guess", newPassword: "new-password-2" })).status).toBe(400);
    expect((await post("/password/reset", { token: "guess", newPassword: "new-password-2" })).status).toBe(429);
  });
});
