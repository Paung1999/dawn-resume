import jwt, { type JwtPayload } from "jsonwebtoken";
import type { RequestHandler } from "express";
import { env } from "../config/env";
import { AppError } from "../utils/errors";

type AccessPayload = JwtPayload & {
  sub: string;
  type: "access";
};

export const authenticate: RequestHandler = (req, _res, next) => {
  const header = req.header("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;

  if (!token) {
    return next(new AppError(401, "UNAUTHORIZED", "Authentication is required."));
  }

  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessPayload;
    if (payload.type !== "access" || !payload.sub) {
      return next(new AppError(401, "UNAUTHORIZED", "The access token is invalid."));
    }
    req.userId = payload.sub;
    next();
  } catch {
    next(new AppError(401, "UNAUTHORIZED", "The access token is invalid or expired."));
  }
};

