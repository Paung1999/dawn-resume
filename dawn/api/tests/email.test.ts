import { afterEach, describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({ NODE_ENV: "development", EMAIL_PROVIDER: "log", RESEND_API_KEY: "key-1", EMAIL_FROM: "dawn <no-reply@example.com>" }));
vi.mock("../src/config/env", () => ({ env }));

import { canSendEmail, sendEmail } from "../src/services/email";

const email = { to: "mya@example.com", subject: "Reset", text: "secret-link", html: "<p>secret-link</p>" };

afterEach(() => {
  Object.assign(env, { NODE_ENV: "development", EMAIL_PROVIDER: "log" });
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("sending email", () => {
  it("prints the email in development, and never in production", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    await sendEmail(email);
    expect(log.mock.calls[0][0]).toContain("secret-link");

    log.mockClear();
    env.NODE_ENV = "production";
    expect(canSendEmail()).toBe(false);
    await expect(sendEmail(email)).rejects.toThrow("No email provider");
    expect(log).not.toHaveBeenCalled();
  });

  it("sends through Resend, and reports a refusal without repeating its reply", async () => {
    Object.assign(env, { NODE_ENV: "production", EMAIL_PROVIDER: "resend" });
    const request = vi.fn().mockResolvedValueOnce(new Response("{}")).mockResolvedValueOnce(new Response("mya@example.com is bad", { status: 422 }));
    vi.stubGlobal("fetch", request);

    expect(canSendEmail()).toBe(true);
    await sendEmail(email);
    const [url, options] = request.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(options.headers.authorization).toBe("Bearer key-1");
    expect(JSON.parse(options.body)).toEqual({ from: env.EMAIL_FROM, to: ["mya@example.com"], subject: "Reset", text: "secret-link", html: "<p>secret-link</p>" });
    await expect(sendEmail(email)).rejects.toThrow("The email provider answered with status 422.");
  });
});
