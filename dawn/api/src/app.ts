import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env";
import { requestId } from "./middleware/requestId";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { authRouter } from "./modules/auth/routes";
import { resumeSourceRouter } from "./modules/resumeSources/routes";
import { resumeBuilderRouter } from "./modules/resumeBuilder/routes";
import { jobRouter } from "./modules/jobs/routes";
import { analysisRouter } from "./modules/analyses/routes";
import { resumeCheckRouter } from "./modules/resumeChecks/routes";

export const app = express();

app.disable("x-powered-by");
if (env.TRUST_PROXY) {
  app.set("trust proxy", 1);
}
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    const configuredOrigins = env.CORS_ORIGIN.split(",").map((value) => value.trim());
    if (!origin || configuredOrigins.includes(origin)) {
      callback(null, true);
      return;
    }

    if (env.NODE_ENV === "development") {
      try {
        const parsedOrigin = new URL(origin);
        const isLocalWebOrigin = parsedOrigin.protocol === "http:"
          && (parsedOrigin.hostname === "localhost" || parsedOrigin.hostname === "127.0.0.1");
        if (isLocalWebOrigin) {
          callback(null, true);
          return;
        }
      } catch {
        // Invalid origins fall through to the denied path.
      }
    }

    callback(null, false);
  },
  credentials: true,
  exposedHeaders: ["Content-Disposition"]
}));
app.use(requestId);
app.use(express.json({ limit: "2mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "dawn-api", timestamp: new Date().toISOString() });
});

app.use("/v1/auth", authRouter);
app.use("/v1/resumes", resumeBuilderRouter);
app.use("/v1/resume-sources", resumeSourceRouter);
app.use("/v1/jobs", jobRouter);
app.use("/v1/analyses", analysisRouter);
app.use("/v1/resume-checks", resumeCheckRouter);

app.use(notFoundHandler);
app.use(errorHandler);
