import type { AddressInfo } from "node:net";
import express from "express";
import type { Server } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";

const mockDb = vi.hoisted(() => ({
  refreshToken: {
    updateMany: vi.fn(),
    create: vi.fn()
  },
  transaction: vi.fn()
}));

vi.mock("../src/db", () => ({
  prisma: {
    refreshToken: mockDb.refreshToken,
    $transaction: mockDb.transaction
  }
}));

import { errorHandler } from "../src/middleware/errorHandler";
import { authRouter } from "../src/modules/auth/routes";
import { hashToken, issueRefreshToken } from "../src/services/token";

let server: Server | undefined;

afterEach(async () => {
  if (server) {
    await new Promise<void>((resolve, reject) => {
      server!.close((error) => error ? reject(error) : resolve());
    });
    server = undefined;
  }
  vi.resetAllMocks();
});

describe("refresh-token rotation", () => {
  it("allows only one of two simultaneous refreshes to rotate a token", async () => {
    let revokedAt: Date | null = null;
    const refreshToken = issueRefreshToken("user-1");
    const tokenHash = hashToken(refreshToken);
    const storedExpiry = new Date(Date.now() + 60_000);

    mockDb.transaction.mockImplementation(async (operation) => operation({ refreshToken: mockDb.refreshToken }));
    mockDb.refreshToken.updateMany.mockImplementation(async (args) => {
      await Promise.resolve();
      const now = args.where.expiresAt.gt as Date;
      if (
        args.where.tokenHash !== tokenHash
        || args.where.revokedAt !== null
        || now >= storedExpiry
        || revokedAt !== null
      ) {
        return { count: 0 };
      }

      revokedAt = args.data.revokedAt as Date;
      return { count: 1 };
    });
    mockDb.refreshToken.create.mockResolvedValue({});

    const app = express();
    app.use(express.json());
    app.use("/v1/auth", authRouter);
    app.use(errorHandler);
    server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server!.once("listening", resolve));
    const address = server.address() as AddressInfo;
    const url = `http://127.0.0.1:${address.port}/v1/auth/refresh`;

    const responses = await Promise.all([1, 2].map(() => fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ refreshToken })
    })));
    const statusCodes = responses.map((response) => response.status).sort();
    const bodies = await Promise.all(responses.map((response) => response.json()));

    expect(statusCodes).toEqual([200, 401]);
    expect(bodies).toContainEqual(expect.objectContaining({
      error: expect.objectContaining({ code: "INVALID_REFRESH_TOKEN" })
    }));
    const successfulBody = bodies.find((body) => "accessToken" in body) as Record<string, unknown>;
    expect(successfulBody).toEqual({
      accessToken: expect.any(String),
      refreshToken: expect.any(String)
    });
    expect(mockDb.transaction).toHaveBeenCalledTimes(2);
    expect(mockDb.refreshToken.updateMany).toHaveBeenCalledTimes(2);
    expect(mockDb.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { tokenHash, revokedAt: null, expiresAt: { gt: expect.any(Date) } },
      data: { revokedAt: expect.any(Date) }
    });
    expect(mockDb.refreshToken.create).toHaveBeenCalledTimes(1);
  });
});
