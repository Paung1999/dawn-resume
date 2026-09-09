import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env";
import { requestId } from "./middleware/requestId";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { authRouter } from "./modules/auth/routes";
import { resumeRouter } from "./modules/resumes/routes";
import { jobRouter } from "./modules/jobs/routes";
import { analysisRouter } from "./modules/analyses/routes";
import { resumeCheckRouter } from "./modules/resumeChecks/routes";

export const app = express();

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({
  origin: env.CORS_ORIGIN.split(",").map((value) => value.trim()),
  credentials: true
}));
app.use(requestId);
app.use(express.json({ limit: "2mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "dawn-api", timestamp: new Date().toISOString() });
});

app.use("/v1/auth", authRouter);
app.use("/v1/resumes", resumeRouter);
app.use("/v1/jobs", jobRouter);
app.use("/v1/analyses", analysisRouter);
app.use("/v1/resume-checks", resumeCheckRouter);

app.use(notFoundHandler);
app.use(errorHandler);
