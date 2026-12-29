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

  it("requires a key and a sender for the resend email provider", () => {
    expect(parseEnvironment(validEnvironment).EMAIL_PROVIDER).toBe("log");
    expect(() => parseEnvironment({ ...validEnvironment, EMAIL_PROVIDER: "resend", RESEND_API_KEY: "" }))
      .toThrow(/RESEND_API_KEY: is required[\s\S]*EMAIL_FROM: is required/);
  });

  it("requires the Supabase URL and service role key for the supabase storage driver", () => {
    expect(parseEnvironment(validEnvironment).STORAGE_DRIVER).toBe("local");
    expect(() => parseEnvironment({ ...validEnvironment, STORAGE_DRIVER: "supabase", SUPABASE_URL: "" }))
      .toThrow(/SUPABASE_URL: is required[\s\S]*SUPABASE_SERVICE_ROLE_KEY: is required/);
    expect(parseEnvironment({
      ...validEnvironment,
      STORAGE_DRIVER: "supabase",
      SUPABASE_URL: "https://project.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "service-key"
    }).SUPABASE_STORAGE_BUCKET).toBe("uploads");
  });

  it("enables proxy trust only when explicitly configured", () => {
    expect(parseEnvironment(validEnvironment).TRUST_PROXY).toBe(false);
    expect(parseEnvironment({ ...validEnvironment, TRUST_PROXY: "true" }).TRUST_PROXY).toBe(true);
  });
});
