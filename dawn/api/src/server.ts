import { app } from "./app";
import { env } from "./config/env";
import { prisma } from "./db";

const host = "127.0.0.1";
const server = app.listen(env.PORT, host, () => {
  console.log("dawn API listening on http://" + host + ":" + env.PORT);
});

async function shutdown(signal: string) {
  console.log(signal + " received, shutting down");
  await prisma.$disconnect();
  server.close(() => process.exit(0));
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

