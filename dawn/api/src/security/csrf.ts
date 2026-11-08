import type { Request } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { AppError } from "../utils/errors";

export const REFRESH_COOKIE_NAME = "dawn.refresh";
export const REFRESH_COOKIE_PATH = "/v1/auth";
const CSRF_TOKEN_TTL = "15m";

export function getCookie(req: Request, name: string): string | undefined {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return undefined;

  for (const cookie of cookieHeader.split(";")) {
    const separator = cookie.indexOf("=");
    if (separator < 0 || cookie.slice(0, separator).trim() !== name) continue;
    return cookie.slice(separator + 1).trim();
  }

  return undefined;
}

export function isAllowedWebOrigin(origin: string): boolean {
  const configuredOrigins = env.CORS_ORIGIN.split(",").map((value) => value.trim());
  if (configuredOrigins.includes(origin)) return true;
  if (env.NODE_ENV !== "development") return false;

  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.origin === origin
      && parsedOrigin.protocol === "http:"
      && (parsedOrigin.hostname === "localhost" || parsedOrigin.hostname === "127.0.0.1");
  } catch {
    return false;
  }
}

export function issueCsrfToken(): string {
  return jwt.sign({ type: "csrf" }, env.JWT_ACCESS_SECRET, { expiresIn: CSRF_TOKEN_TTL });
}

export function assertValidCsrfRequest(req: Request): void {
  const origin = req.header("origin");
  if (!origin || !isAllowedWebOrigin(origin)) {
    throw new AppError(403, "CSRF_VALIDATION_FAILED", "The request origin is not allowed.");
  }

  const csrfToken = req.header("x-csrf-token");
  if (!csrfToken) {
    throw new AppError(403, "CSRF_VALIDATION_FAILED", "A valid CSRF token is required.");
  }

  try {
    const payload = jwt.verify(csrfToken, env.JWT_ACCESS_SECRET);
    if (typeof payload === "string" || payload.type !== "csrf") {
      throw new Error("Invalid CSRF token type.");
    }
  } catch {
    throw new AppError(403, "CSRF_VALIDATION_FAILED", "A valid CSRF token is required.");
  }
}
