import crypto from "node:crypto";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { env } from "../../config/env";
import { prisma } from "../../db";
import { canSendEmail, sendEmail } from "../../services/email";
import { hashPassword } from "../../services/password";
import { hashToken } from "../../services/token";
import { AppError, asyncHandler } from "../../utils/errors";

const LINK_MINUTES = 30;
const REQUESTS_PER_IP = 10;
const REQUESTS_PER_ACCOUNT = 3;
const RESETS_PER_IP = 10;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

const emailSchema = z.string().trim().toLowerCase().email();
const forgotSchema = z.object({ email: emailSchema }).strict();
const resetSchema = z.object({
  token: z.string().min(1).max(200),
  newPassword: z.string().min(8, "Use at least 8 characters.").max(128)
}).strict();

const tooMany = () => new AppError(429, "PASSWORD_RESET_RATE_LIMITED", "Too many attempts. Please try again in 15 minutes.");
const invalidLink = () => new AppError(400, "INVALID_RESET_LINK", "This link has expired or was already used.");

const requestIpLimit = rateLimit({
  windowMs: RATE_LIMIT_WINDOW_MS,
  limit: REQUESTS_PER_IP,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => next(tooMany())
});

// Counts every address alike, so reaching the limit says nothing about whether the account exists.
const requestAccountLimit = rateLimit({
  windowMs: RATE_LIMIT_WINDOW_MS,
  limit: REQUESTS_PER_ACCOUNT,
  keyGenerator: (req) => {
    const email = emailSchema.safeParse(req.body?.email);
    return `account:${email.success ? email.data : "invalid"}`;
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => next(tooMany())
});

const resetIpLimit = rateLimit({
  windowMs: RATE_LIMIT_WINDOW_MS,
  limit: RESETS_PER_IP,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => next(tooMany())
});

async function sendResetLink(email: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.deletedAt) return;

  const token = crypto.randomBytes(32).toString("base64url");
  const now = Date.now();
  await prisma.passwordResetToken.deleteMany({ where: { userId: user.id, expiresAt: { lte: new Date(now) } } });
  await prisma.passwordResetToken.create({
    data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(now + LINK_MINUTES * 60 * 1000) }
  });

  // After the "#", so the token is never sent to a web server or in a Referer header.
  const link = `${env.WEB_APP_URL.replace(/\/+$/, "")}/reset-password#token=${token}`;
  const ignore = "If you didn't ask for this, ignore this email. Your password stays the same.";
  await sendEmail({
    to: user.email,
    subject: "Reset your dawn password",
    text: `Use this link to choose a new password:\n\n${link}\n\nIt works once and expires in ${LINK_MINUTES} minutes.\n\n${ignore}`,
    html: `<p>Use this link to choose a new password:</p><p><a href="${link}">Choose a new password</a></p><p>It works once and expires in ${LINK_MINUTES} minutes.</p><p>${ignore}</p>`
  });
}

/**
 * Forgotten passwords: email a single-use link, then swap it for a new password.
 * `clearLoginAttempts` lets someone locked out by wrong guesses sign in with the new password straight away.
 */
export function passwordResetRouter(clearLoginAttempts: (email: string) => void) {
  const router = Router();

  router.post("/password/forgot", requestIpLimit, requestAccountLimit, asyncHandler(async (req, res) => {
    const { email } = forgotSchema.parse(req.body);
    if (!canSendEmail()) {
      throw new AppError(503, "EMAIL_UNAVAILABLE", "dawn can't send email right now. Please try again later.");
    }
    // Answer before looking the account up, so neither the reply nor its timing shows whether it exists.
    res.status(202).json({ status: "accepted" });
    void sendResetLink(email).catch((error: unknown) => {
      console.error({ event: "password_reset_email_failed", requestId: req.id, message: error instanceof Error ? error.message : "Unknown error" });
    });
  }));

  router.post("/password/reset", resetIpLimit, asyncHandler(async (req, res) => {
    const input = resetSchema.parse(req.body);
    const link = { tokenHash: hashToken(input.token), expiresAt: { gt: new Date() } };
    const found = await prisma.passwordResetToken.findFirst({ where: link, include: { user: true } });
    if (!found || found.user.deletedAt) throw invalidLink();

    const { user } = found;
    const passwordHash = await hashPassword(input.newPassword);
    await prisma.$transaction(async (tx) => {
      // Deleting the link claims it: of two requests at once, only one deletes a row.
      const claimed = await tx.passwordResetToken.deleteMany({ where: link });
      if (claimed.count !== 1) throw invalidLink();
      await tx.passwordResetToken.deleteMany({ where: { userId: user.id } });
      await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
      await tx.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.auditEvent.create({ data: { userId: user.id, action: "account.password_reset", entityType: "User", entityId: user.id } });
    });
    clearLoginAttempts(user.email);
    res.status(204).send();
  }));

  return router;
}
