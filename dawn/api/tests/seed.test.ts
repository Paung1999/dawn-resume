import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const tsxCli = resolve(process.cwd(), "node_modules/tsx/dist/cli.mjs");
const seedScript = resolve(process.cwd(), "prisma/seed.ts");

function runSeed(environment: NodeJS.ProcessEnv) {
  return spawnSync(process.execPath, [tsxCli, seedScript], {
    encoding: "utf8",
    env: { ...process.env, ...environment }
  });
}

describe("demo seed configuration", () => {
  it("exits with an error in production", () => {
    const result = runSeed({ NODE_ENV: "production", SEED_DEMO_PASSWORD: "test-only-password" });

    expect(result.status).toBe(1);
    expect(`${result.stdout}\n${result.stderr}`).toContain("The demo seed script cannot run in production.");
  });

  it("exits when the demo password is missing", () => {
    const result = runSeed({ NODE_ENV: "development", SEED_DEMO_PASSWORD: "" });

    expect(result.status).toBe(1);
    expect(`${result.stdout}\n${result.stderr}`).toContain("SEED_DEMO_PASSWORD must be set");
  });
});
