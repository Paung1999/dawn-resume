import { Prisma } from "@prisma/client";
import { z } from "zod";
import type { NextFunction, Request, Response } from "express";

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    void handler(req, res, next).catch(next);
  };
}

export function toSafeError(error: unknown) {
  if (error instanceof AppError) return error;
  if (error instanceof z.ZodError) {
    return new AppError(400, "VALIDATION_ERROR", "The request is invalid.", error.flatten().fieldErrors);
  }
  if (error && typeof error === "object" && "type" in error && "status" in error) {
    const bodyParserError = error as { type?: unknown; status?: unknown };
    if (bodyParserError.type === "entity.parse.failed" && bodyParserError.status === 400) {
      return new AppError(400, "INVALID_JSON", "The request body contains invalid JSON.");
    }
    if (bodyParserError.type === "entity.too.large" && bodyParserError.status === 413) {
      return new AppError(413, "PAYLOAD_TOO_LARGE", "The request body is too large.");
    }
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") return new AppError(409, "CONFLICT", "A record with this value already exists.");
    if (error.code === "P2025") return new AppError(404, "NOT_FOUND", "The requested record was not found.");
  }
  return new AppError(500, "INTERNAL_SERVER_ERROR", "An unexpected error occurred.");
}

