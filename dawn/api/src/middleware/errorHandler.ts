import type { ErrorRequestHandler, RequestHandler } from "express";
import { env } from "../config/env";
import { AppError, toSafeError } from "../utils/errors";

export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(new AppError(404, "NOT_FOUND", "The requested route was not found."));
};

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  const safeError = toSafeError(error);
  if (safeError.statusCode >= 500) {
    console.error({ requestId: req.id, error });
  }

  res.status(safeError.statusCode).json({
    error: {
      code: safeError.code,
      message: safeError.message,
      requestId: req.id,
      ...(env.NODE_ENV !== "production" && safeError.details ? { fields: safeError.details } : {})
    }
  });
};

