import { app } from "./app";
import { env } from "./config/env";
import { prisma } from "./db";
import { failInterruptedAiWork } from "./modules/aiWork/limits";

const host = env.HOST ?? (env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1");
let server: ReturnType<typeof app.listen> | undefined;

async function startServer() {
  await failInterruptedAiWork();
  server = app.listen(env.PORT, host, () => {
    console.log("dawn API listening on http://" + host + ":" + env.PORT);
  });
}

void startServer().catch(async (error: unknown) => {
  console.error("API startup failed", error);
  try {
    await prisma.$disconnect();
  } catch (disconnectError) {
    console.error("API startup cleanup failed", disconnectError);
  }
  process.exitCode = 1;
});

async function shutdown(signal: string) {
  console.log(signal + " received, shutting down");
  await prisma.$disconnect();
  if (server) {
    server.close(() => process.exit(0));
  } else {
    process.exit(0);
  }
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

