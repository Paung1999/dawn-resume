import crypto from "node:crypto";
import type { RequestHandler } from "express";

declare global {
  namespace Express {
    interface Request {
      id: string;
      userId?: string;
    }
  }
}

export const requestId: RequestHandler = (req, res, next) => {
  req.id = req.header("x-request-id") || crypto.randomUUID();
  res.setHeader("x-request-id", req.id);
  next();
};

