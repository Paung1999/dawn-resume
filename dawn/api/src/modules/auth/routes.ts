import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import jwt from "jsonwebtoken";
import { env } from "../../config/env";
import { prisma } from "../../db";
import { authenticate } from "../../middleware/auth";
import { hashPassword, verifyPassword } from "../../services/password";
import { hashToken, issueAccessToken, issueRefreshToken, refreshTokenExpiry } from "../../services/token";
import { AppError, asyncHandler } from "../../utils/errors";

const router = Router();

const LOGIN_IP_LIMIT = 10;
const LOGIN_ACCOUNT_LIMIT = 5;
const REGISTER_IP_LIMIT = 5;
const REFRESH_IP_LIMIT = 30;
const AUTH_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const REGISTER_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

const loginIpRateLimit = rateLimit({
  windowMs: AUTH_RATE_LIMIT_WINDOW_MS,
  limit: LOGIN_IP_LIMIT,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => next(new AppError(429, "LOGIN_RATE_LIMITED", "Too many login attempts. Please try again later."))
});

const loginAccountRateLimit = rateLimit({
  windowMs: AUTH_RATE_LIMIT_WINDOW_MS,
  limit: LOGIN_ACCOUNT_LIMIT,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    return email ? `account:${email}` : "account:invalid";
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => next(new AppError(429, "LOGIN_RATE_LIMITED", "Too many login attempts for this account. Please try again later."))
});

const registerIpRateLimit = rateLimit({
  windowMs: REGISTER_RATE_LIMIT_WINDOW_MS,
  limit: REGISTER_IP_LIMIT,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => next(new AppError(429, "REGISTER_RATE_LIMITED", "Too many registration attempts. Please try again later."))
});

const refreshIpRateLimit = rateLimit({
  windowMs: AUTH_RATE_LIMIT_WINDOW_MS,
  limit: REFRESH_IP_LIMIT,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => next(new AppError(429, "REFRESH_RATE_LIMITED", "Too many token refresh attempts. Please try again later."))
});

const credentialsSchema = z.object({
  email: z.string().email().transform((email) => email.toLowerCase().trim()),
  password: z.string().min(8).max(128)
});

const registerSchema = credentialsSchema.extend({
  name: z.string().trim().min(1).max(120)
});

function publicUser(user: { id: string; email: string; name: string; role: string; createdAt: Date }) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    createdAt: user.createdAt
  };
}

async function createSession(
  userId: string,
  deviceName?: string,
  client: Pick<PrismaClient, "refreshToken"> = prisma
) {
  const accessToken = issueAccessToken(userId);
  const refreshToken = issueRefreshToken(userId);

  await client.refreshToken.create({
    data: {
      userId,
      tokenHash: hashToken(refreshToken),
      expiresAt: refreshTokenExpiry(),
      deviceName
    }
  });

  return { accessToken, refreshToken };
}

router.post("/register", registerIpRateLimit, asyncHandler(async (req, res) => {
  const input = registerSchema.parse(req.body);
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw new AppError(409, "EMAIL_IN_USE", "An account with this email already exists.");

  const user = await prisma.user.create({
    data: {
      email: input.email,
      name: input.name,
      passwordHash: await hashPassword(input.password),
      preferences: { create: {} }
    }
  });
  const tokens = await createSession(user.id);
  res.status(201).json({ user: publicUser(user), ...tokens });
}));

router.post("/login", loginIpRateLimit, loginAccountRateLimit, asyncHandler(async (req, res) => {
  const input = credentialsSchema.parse(req.body);
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user || user.deletedAt || !(await verifyPassword(input.password, user.passwordHash))) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
  }

  const tokens = await createSession(user.id, req.header("user-agent"));
  res.json({ user: publicUser(user), ...tokens });
}));

router.post("/refresh", refreshIpRateLimit, asyncHandler(async (req, res) => {
  const refreshToken = z.object({ refreshToken: z.string().min(1) }).parse(req.body).refreshToken;

  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as jwt.JwtPayload;
  } catch {
    throw new AppError(401, "INVALID_REFRESH_TOKEN", "The refresh token is invalid or expired.");
  }

  if (payload.type !== "refresh" || typeof payload.sub !== "string") {
    throw new AppError(401, "INVALID_REFRESH_TOKEN", "The refresh token is invalid.");
  }

  const tokenHash = hashToken(refreshToken);
  const now = new Date();
  const tokens = await prisma.$transaction(async (tx) => {
    const revoked = await tx.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null, expiresAt: { gt: now } },
      data: { revokedAt: now }
    });
    if (revoked.count !== 1) {
      throw new AppError(401, "INVALID_REFRESH_TOKEN", "The refresh token is invalid or expired.");
    }

    return createSession(payload.sub!, undefined, tx);
  });
  res.json(tokens);
}));

router.post("/logout", asyncHandler(async (req, res) => {
  const parsed = z.object({ refreshToken: z.string().min(1) }).safeParse(req.body);
  if (parsed.success) {
    await prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(parsed.data.refreshToken), revokedAt: null },
      data: { revokedAt: new Date() }
    });
  }
  res.status(204).send();
}));

router.get("/me", authenticate, asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.userId! } });
  if (!user || user.deletedAt) throw new AppError(404, "USER_NOT_FOUND", "The user was not found.");
  res.json({ user: publicUser(user) });
}));

export { router as authRouter };

