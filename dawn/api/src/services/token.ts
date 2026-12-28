import crypto from "node:crypto";
import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env";

export function issueAccessToken(userId: string) {
  const options: SignOptions = { expiresIn: env.ACCESS_TOKEN_TTL as SignOptions["expiresIn"] };
  return jwt.sign({ sub: userId, type: "access" }, env.JWT_ACCESS_SECRET, options);
}

export function issueRefreshToken(userId: string) {
  return jwt.sign(
    { sub: userId, type: "refresh" },
    env.JWT_REFRESH_SECRET,
    {
      expiresIn: (String(env.REFRESH_TOKEN_TTL_DAYS) + "d") as SignOptions["expiresIn"],
      // JWT times have one-second resolution, so a random id keeps same-second tokens distinct.
      jwtid: crypto.randomUUID()
    }
  );
}

export function hashToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function refreshTokenExpiry() {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + env.REFRESH_TOKEN_TTL_DAYS);
  return expiresAt;
}

