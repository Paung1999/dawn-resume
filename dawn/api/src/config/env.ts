import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().default("postgresql://postgres:postgres@localhost:5432/dawn?schema=public"),
  JWT_ACCESS_SECRET: z.string().min(16).default("dev-access-secret-change-me"),
  JWT_REFRESH_SECRET: z.string().min(16).default("dev-refresh-secret-change-me"),
  ACCESS_TOKEN_TTL: z.string().default("15m"),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  WEB_APP_URL: z.string().url().default("http://localhost:5173"),
  UPLOAD_DIR: z.string().default("storage/uploads"),
  MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(10 * 1024 * 1024),
  MAX_RESUME_PAGES: z.coerce.number().int().positive().default(10),
  PUPPETEER_EXECUTABLE_PATH: z.string().optional(),
  AI_PROVIDER: z.enum(["mock", "openai-compatible"]).default("mock"),
  AI_BASE_URL: z.string().url().default("https://api.openai.com/v1"),
  AI_API_KEY: z.string().optional(),
  AI_MODEL: z.string().optional(),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(30000),
  LANGUAGETOOL_URL: z.string().url().default("http://localhost:8010"),
  LANGUAGETOOL_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
  SPELLCHECK_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(20)
});

export const env = envSchema.parse(process.env);

if (env.NODE_ENV === "production") {
  if (env.JWT_ACCESS_SECRET.startsWith("dev-") || env.JWT_REFRESH_SECRET.startsWith("dev-")) {
    throw new Error("Production JWT secrets must be explicitly configured.");
  }
  if (env.WEB_APP_URL.includes("localhost") || env.WEB_APP_URL.includes("127.0.0.1")) {
    throw new Error("WEB_APP_URL must point to the deployed web app in production.");
  }
  if (env.AI_PROVIDER === "openai-compatible" && (!env.AI_API_KEY || !env.AI_MODEL)) {
    throw new Error("AI_API_KEY and AI_MODEL are required for the openai-compatible provider.");
  }
}
