import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

/** Treats an empty .env value ("AI_MAX_OUTPUT_TOKENS=") as not set. */
function blankToUndefined(value: unknown) {
  return typeof value === "string" && value.trim() === "" ? undefined : value;
}

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]),
  TRUST_PROXY: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
  PORT: z.coerce.number().int().positive().default(4000),
  // Network address to listen on. Unset: 0.0.0.0 in production, so hosts like Render can reach it,
  // and 127.0.0.1 elsewhere, so a development server isn't exposed to the local network.
  HOST: z.preprocess(blankToUndefined, z.string().optional()),
  DATABASE_URL: z.string().default("postgresql://postgres:postgres@localhost:5432/dawn?schema=public"),
  JWT_ACCESS_SECRET: z.string().min(32, "must be at least 32 characters"),
  JWT_REFRESH_SECRET: z.string().min(32, "must be at least 32 characters"),
  ACCESS_TOKEN_TTL: z.string().default("15m"),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  REFRESH_COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
  AUTH_LEGACY_REFRESH_COMPAT: z.enum(["true", "false"]).default("true").transform((value) => value === "true"),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  WEB_APP_URL: z.string().url().default("http://localhost:5173"),
  // log prints emails to the console (development only); resend sends them through resend.com.
  EMAIL_PROVIDER: z.enum(["log", "resend"]).default("log"),
  RESEND_API_KEY: z.preprocess(blankToUndefined, z.string().optional()),
  EMAIL_FROM: z.preprocess(blankToUndefined, z.string().optional()),
  // local keeps uploads on this server's disk; supabase keeps them in a private Supabase Storage bucket.
  STORAGE_DRIVER: z.enum(["local", "supabase"]).default("local"),
  UPLOAD_DIR: z.string().default("storage/uploads"),
  SUPABASE_URL: z.preprocess(blankToUndefined, z.string().url().optional()),
  SUPABASE_SERVICE_ROLE_KEY: z.preprocess(blankToUndefined, z.string().optional()),
  SUPABASE_STORAGE_BUCKET: z.string().default("uploads"),
  MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(10 * 1024 * 1024),
  MAX_RESUME_PAGES: z.coerce.number().int().positive().default(10),
  PUPPETEER_EXECUTABLE_PATH: z.string().optional(),
  AI_PROVIDER: z.enum(["mock", "openai-compatible"]).default("mock"),
  AI_BASE_URL: z.string().url().default("https://api.openai.com/v1"),
  AI_API_KEY: z.string().optional(),
  AI_MODEL: z.string().optional(),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(30000),
  // Reasoning models spend part of the answer limit thinking; without room left the JSON is cut off.
  AI_MAX_OUTPUT_TOKENS: z.preprocess(blankToUndefined, z.coerce.number().int().positive().optional()),
  // Sent only when set, because providers without reasoning models reject the parameter.
  AI_REASONING_EFFORT: z.preprocess(blankToUndefined, z.enum(["minimal", "low", "medium", "high"]).optional()),
  AI_DAILY_QUOTA: z.coerce.number().int().positive().default(20),
  AI_WORK_CONCURRENCY: z.coerce.number().int().positive().default(3),
  AI_WORK_MAX_QUEUE: z.coerce.number().int().positive().default(20),
  LANGUAGETOOL_URL: z.string().url().default("http://localhost:8010"),
  LANGUAGETOOL_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
  SPELLCHECK_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(20)
}).superRefine((values, context) => {
  if (values.JWT_ACCESS_SECRET === values.JWT_REFRESH_SECRET) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["JWT_REFRESH_SECRET"],
      message: "must differ from JWT_ACCESS_SECRET"
    });
  }
  if (values.STORAGE_DRIVER === "supabase") {
    for (const key of ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"] as const) {
      if (!values[key]) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: [key], message: "is required when STORAGE_DRIVER is supabase" });
      }
    }
  }
  if (values.EMAIL_PROVIDER === "resend") {
    for (const key of ["RESEND_API_KEY", "EMAIL_FROM"] as const) {
      if (!values[key]) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: [key], message: "is required when EMAIL_PROVIDER is resend" });
      }
    }
  }
  if (values.REFRESH_COOKIE_SAME_SITE === "none" && values.NODE_ENV !== "production") {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["REFRESH_COOKIE_SAME_SITE"],
      message: "none requires production HTTPS"
    });
  }
});

export function parseEnvironment(values: Record<string, unknown> = process.env) {
  const result = envSchema.safeParse(values);
  if (!result.success) {
    const issues = result.error.issues.map((issue) => {
      const field = issue.path.length > 0 ? issue.path.join(".") : "environment";
      return `- ${field}: ${issue.message}`;
    });
    throw new Error(`Invalid environment configuration:\n${issues.join("\n")}`);
  }
  return result.data;
}

export const env = parseEnvironment();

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
