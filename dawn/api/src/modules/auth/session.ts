import type { Request, Response } from "express";
import { env } from "../../config/env";
import { getCookie, REFRESH_COOKIE_NAME, REFRESH_COOKIE_PATH } from "../../security/csrf";

const COOKIE_MAX_AGE_MS = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;
const DEVICE_NAME_MAX_LENGTH = 120;

/**
 * Native apps send `x-auth-transport: token`. They keep the refresh token in the device's secure storage and send it
 * in the request body, so no cookie is set or read. Browsers never send the token by themselves, so this mode needs
 * no CSRF check, and it does not depend on AUTH_LEGACY_REFRESH_COMPAT.
 */
export function usesTokenTransport(req: Request): boolean {
  return req.header("x-auth-transport") === "token";
}

/** A label for the session list: the app's own device name if it sent one, otherwise the user agent. */
export function deviceNameFor(req: Request): string | undefined {
  const name = (req.header("x-device-name") || req.header("user-agent") || "").trim();
  return name ? name.slice(0, DEVICE_NAME_MAX_LENGTH) : undefined;
}

/**
 * The refresh token of the session making this request, if the request carries it: the cookie for the web app, or
 * the `x-refresh-token` header for a native app.
 */
export function currentRefreshTokenFor(req: Request): string | undefined {
  if (usesTokenTransport(req)) return req.header("x-refresh-token") || undefined;
  return getCookie(req, REFRESH_COOKIE_NAME);
}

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
