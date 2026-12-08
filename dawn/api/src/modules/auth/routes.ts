import { Router, type Request, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import jwt from "jsonwebtoken";
import { env } from "../../config/env";
import { prisma } from "../../db";
import { authenticate } from "../../middleware/auth";
import {
  assertValidCsrfRequest,
  getCookie,
  issueCsrfToken,
  REFRESH_COOKIE_NAME
} from "../../security/csrf";
import { hashPassword, verifyPassword } from "../../services/password";
import { hashToken, issueAccessToken, issueRefreshToken, refreshTokenExpiry } from "../../services/token";
import { AppError, asyncHandler } from "../../utils/errors";
import { accountRouter } from "./account";
import {
  clearRefreshCookie,
  deviceNameFor,
  publicPreferences,
  publicUser,
  setRefreshCookie,
  usesTokenTransport
} from "./session";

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


function respondWithSession(
  req: Request,
  res: Response,
  tokens: { accessToken: string; refreshToken: string },
  user?: ReturnType<typeof publicUser>
) {
  const response: { user?: ReturnType<typeof publicUser>; accessToken: string; refreshToken?: string } = {
    ...(user ? { user } : {}),
    accessToken: tokens.accessToken
  };
  if (usesTokenTransport(req)) {
    response.refreshToken = tokens.refreshToken;
    res.json(response);
    return;
  }

  setRefreshCookie(res, tokens.refreshToken);
  if (env.AUTH_LEGACY_REFRESH_COMPAT && req.header("x-auth-transport") !== "cookie") {
    response.refreshToken = tokens.refreshToken;
  }
  res.json(response);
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
  const tokens = await createSession(user.id, deviceNameFor(req));
  res.status(201);
  respondWithSession(req, res, tokens, publicUser(user));
}));

router.post("/login", loginIpRateLimit, loginAccountRateLimit, asyncHandler(async (req, res) => {
  const input = credentialsSchema.parse(req.body);
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user || user.deletedAt || !(await verifyPassword(input.password, user.passwordHash))) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
  }

  const tokens = await createSession(user.id, deviceNameFor(req));
  respondWithSession(req, res, tokens, publicUser(user));
}));

router.get("/csrf", (_req, res) => {
  res.json({ csrfToken: issueCsrfToken() });
});

const bodyRefreshTokenSchema = z.object({ refreshToken: z.string().min(1) });

/**
 * Finds the refresh token a refresh or logout request is about. A native app sends it in the body. The web app sends
 * it as a cookie, which needs a CSRF check. Older web clients may still send it in the body while
 * AUTH_LEGACY_REFRESH_COMPAT is on.
 */
function refreshTokenFromRequest(req: Request): string | undefined {
  const bodyToken = bodyRefreshTokenSchema.safeParse(req.body);
  if (usesTokenTransport(req)) return bodyToken.success ? bodyToken.data.refreshToken : undefined;

  const cookieRefreshToken = getCookie(req, REFRESH_COOKIE_NAME);
  if (cookieRefreshToken) {
    assertValidCsrfRequest(req);
    return cookieRefreshToken;
  }
  return env.AUTH_LEGACY_REFRESH_COMPAT && bodyToken.success ? bodyToken.data.refreshToken : undefined;
}

router.post("/refresh", refreshIpRateLimit, asyncHandler(async (req, res) => {
  const refreshToken = refreshTokenFromRequest(req);
  if (!refreshToken) {
    throw new AppError(401, "INVALID_REFRESH_TOKEN", "The refresh token is invalid or expired.");
  }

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

    return createSession(payload.sub!, deviceNameFor(req), tx);
  });

  respondWithSession(req, res, tokens);
}));

router.post("/logout", asyncHandler(async (req, res) => {
  const refreshToken = refreshTokenFromRequest(req);
  if (refreshToken) {
    await prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() }
    });
  }
  if (!usesTokenTransport(req)) clearRefreshCookie(res);
  res.status(204).send();
}));

router.get("/me", authenticate, asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.userId! }, include: { preferences: true } });
  if (!user || user.deletedAt) throw new AppError(404, "USER_NOT_FOUND", "The user was not found.");
  res.json({ user: { ...publicUser(user), preferences: publicPreferences(user.preferences) } });
}));

// Account settings live under /v1/auth so they can see this session's refresh cookie.
router.use(accountRouter);

export { router as authRouter };

