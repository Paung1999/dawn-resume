import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { prisma } from "../../db";
import { authenticate } from "../../middleware/auth";
import { getCookie, REFRESH_COOKIE_NAME } from "../../security/csrf";
import { hashPassword, verifyPassword } from "../../services/password";
import { removeUpload, removeUserUploads } from "../../services/storage/localStorage";
import { hashToken } from "../../services/token";
import { AppError, asyncHandler } from "../../utils/errors";
import { clearRefreshCookie, publicPreferences, publicUser } from "./session";

/**
 * Account settings: profile, career preferences, password, and account deletion.
 * Mounted on the /v1/auth router so it can read this session's refresh cookie.
 */
const router = Router();

const PASSWORD_ATTEMPTS_PER_USER = 5;
const PASSWORD_ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

// Changing the password and deleting the account both check the password, so limit guesses per user.
function passwordAttemptLimit(code: string, message: string) {
  return rateLimit({
    windowMs: PASSWORD_ATTEMPT_WINDOW_MS,
    limit: PASSWORD_ATTEMPTS_PER_USER,
    keyGenerator: (req) => `user:${req.userId}`,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new AppError(429, code, message))
  });
}

const passwordChangeLimit = passwordAttemptLimit("PASSWORD_CHANGE_RATE_LIMITED", "Too many password attempts. Please try again later.");
const accountDeleteLimit = passwordAttemptLimit("ACCOUNT_DELETE_RATE_LIMITED", "Too many attempts. Please try again later.");

/** Optional text: trimmed, with an empty string meaning "clear this field". */
const preferenceText = (max: number) => z.string().trim().max(max).transform((value) => value || null).optional();

const updateAccountSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(120).optional(),
  preferences: z.object({
    targetRole: preferenceText(180),
    experienceLevel: preferenceText(60),
    industry: preferenceText(160)
  }).strict().optional()
}).strict().refine((value) => value.name !== undefined || value.preferences !== undefined, "Provide at least one change.");

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8, "Use at least 8 characters.").max(128)
}).strict();

const deleteAccountSchema = z.object({
  password: z.string().min(1).max(128),
  confirmation: z.literal("DELETE", { errorMap: () => ({ message: "Type DELETE to confirm." }) })
}).strict();

async function currentUser(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.deletedAt) throw new AppError(404, "USER_NOT_FOUND", "The user was not found.");
  return user;
}

router.patch("/me", authenticate, asyncHandler(async (req, res) => {
  const input = updateAccountSchema.parse(req.body);
  const userId = req.userId!;
  await currentUser(userId);

  const [user, preferences] = await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: input.name ? { name: input.name } : {} }),
    prisma.userPreference.upsert({
      where: { userId },
      create: { userId, ...(input.preferences ?? {}) },
      update: input.preferences ?? {}
    }),
    prisma.auditEvent.create({
      data: {
        userId,
        action: "account.updated",
        entityType: "User",
        entityId: userId,
        metadataJson: { fields: [...(input.name ? ["name"] : []), ...Object.keys(input.preferences ?? {})] }
      }
    })
  ]);
  res.json({ user: { ...publicUser(user), preferences: publicPreferences(preferences) } });
}));

router.post("/password", authenticate, passwordChangeLimit, asyncHandler(async (req, res) => {
  const input = changePasswordSchema.parse(req.body);
  const user = await currentUser(req.userId!);
  if (!(await verifyPassword(input.currentPassword, user.passwordHash))) {
    throw new AppError(400, "CURRENT_PASSWORD_INCORRECT", "Your current password is incorrect.");
  }
  if (input.newPassword === input.currentPassword) {
    throw new AppError(400, "PASSWORD_UNCHANGED", "Choose a new password that is different from your current one.");
  }

  // Sign out every other session. This session's refresh token (in its cookie) stays valid.
  const currentRefreshToken = getCookie(req, REFRESH_COOKIE_NAME);
  const passwordHash = await hashPassword(input.newPassword);
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
    prisma.refreshToken.updateMany({
      where: {
        userId: user.id,
        revokedAt: null,
        ...(currentRefreshToken ? { tokenHash: { not: hashToken(currentRefreshToken) } } : {})
      },
      data: { revokedAt: new Date() }
    }),
    // A reset link sent before this change must not undo it.
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }),
    prisma.auditEvent.create({ data: { userId: user.id, action: "account.password_changed", entityType: "User", entityId: user.id } })
  ]);
  res.status(204).send();
}));

router.delete("/me", authenticate, accountDeleteLimit, asyncHandler(async (req, res) => {
  const input = deleteAccountSchema.parse(req.body);
  const user = await currentUser(req.userId!);
  if (!(await verifyPassword(input.password, user.passwordHash))) {
    throw new AppError(400, "PASSWORD_INCORRECT", "Your password is incorrect.");
  }

  const files = await prisma.resumeFile.findMany({ where: { resume: { userId: user.id } }, select: { storageKey: true } });
  // Deleting the user removes everything they own (resumes, versions, files, jobs, checks, sessions).
  await prisma.user.delete({ where: { id: user.id } });

  // The account is already gone, so file clean-up problems are logged rather than reported to the user.
  const removals = await Promise.allSettled([...files.map((file) => removeUpload(file.storageKey)), removeUserUploads(user.id)]);
  const failed = removals.filter((result) => result.status === "rejected").length;
  if (failed) console.error({ event: "account_delete_file_cleanup_failed", userId: user.id, failed });

  clearRefreshCookie(res);
  res.status(204).send();
}));

export { router as accountRouter };
