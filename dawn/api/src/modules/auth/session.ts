import type { Response } from "express";
import { env } from "../../config/env";
import { REFRESH_COOKIE_NAME, REFRESH_COOKIE_PATH } from "../../security/csrf";

const COOKIE_MAX_AGE_MS = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;

export function publicUser(user: { id: string; email: string; name: string; role: string; createdAt: Date }) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    createdAt: user.createdAt
  };
}

/** The career preferences the user can edit in Settings. Missing values are null. */
export function publicPreferences(preferences: { targetRole: string | null; experienceLevel: string | null; industry: string | null } | null) {
  return {
    targetRole: preferences?.targetRole ?? null,
    experienceLevel: preferences?.experienceLevel ?? null,
    industry: preferences?.industry ?? null
  };
}

export function setRefreshCookie(res: Response, refreshToken: string) {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: env.REFRESH_COOKIE_SAME_SITE,
    path: REFRESH_COOKIE_PATH,
    maxAge: COOKIE_MAX_AGE_MS
  });
}

export function clearRefreshCookie(res: Response) {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: env.REFRESH_COOKIE_SAME_SITE,
    path: REFRESH_COOKIE_PATH
  });
}
