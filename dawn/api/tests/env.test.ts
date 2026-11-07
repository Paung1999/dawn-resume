import { describe, expect, it } from "vitest";
import { parseEnvironment } from "../src/config/env";

const validEnvironment = {
  NODE_ENV: "test",
  JWT_ACCESS_SECRET: "a".repeat(32),
  JWT_REFRESH_SECRET: "b".repeat(32)
};

describe("environment validation", () => {
  it("requires NODE_ENV and both JWT secrets", () => {
    for (const key of ["NODE_ENV", "JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"] as const) {
      const environment = { ...validEnvironment, [key]: undefined };
      expect(() => parseEnvironment(environment)).toThrow(new RegExp(key));
    }
  });

  it("requires JWT secrets to be at least 32 characters", () => {
    expect(() => parseEnvironment({
      ...validEnvironment,
      JWT_ACCESS_SECRET: "short"
    })).toThrow(/JWT_ACCESS_SECRET: must be at least 32 characters/);
  });

  it("requires the JWT secrets to differ", () => {
    expect(() => parseEnvironment({
      ...validEnvironment,
      JWT_REFRESH_SECRET: validEnvironment.JWT_ACCESS_SECRET
    })).toThrow(/JWT_REFRESH_SECRET: must differ from JWT_ACCESS_SECRET/);
  });

  it("rejects NODE_ENV values outside the supported set", () => {
    expect(() => parseEnvironment({ ...validEnvironment, NODE_ENV: "staging" }))
      .toThrow(/NODE_ENV/);
  });

  it("accepts a valid environment", () => {
    expect(parseEnvironment(validEnvironment)).toMatchObject(validEnvironment);
  });

  it("enables proxy trust only when explicitly configured", () => {
    expect(parseEnvironment(validEnvironment).TRUST_PROXY).toBe(false);
    expect(parseEnvironment({ ...validEnvironment, TRUST_PROXY: "true" }).TRUST_PROXY).toBe(true);
  });
});
