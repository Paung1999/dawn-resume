import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "../src/config/env";
import { OpenAiCompatibleProvider } from "../src/services/ai/openAiCompatibleProvider";

const original = {
  key: env.AI_API_KEY,
  model: env.AI_MODEL,
  maxTokens: env.AI_MAX_OUTPUT_TOKENS,
  effort: env.AI_REASONING_EFFORT
};
const fetchMock = vi.fn();

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const answer = (content: string, finishReason = "stop") => reply({ choices: [{ message: { content }, finish_reason: finishReason }] });
const sentBody = () => JSON.parse(fetchMock.mock.calls[0][1].body as string);

beforeEach(() => {
  env.AI_API_KEY = "test-key";
  env.AI_MODEL = "test-model";
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  env.AI_API_KEY = original.key;
  env.AI_MODEL = original.model;
  env.AI_MAX_OUTPUT_TOKENS = original.maxTokens;
  env.AI_REASONING_EFFORT = original.effort;
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("OpenAI-compatible provider requests", () => {
  it("sends the answer limit and reasoning effort only when they are configured", async () => {
    env.AI_MAX_OUTPUT_TOKENS = undefined;
    env.AI_REASONING_EFFORT = undefined;
    fetchMock.mockResolvedValueOnce(answer("{\"title\":\"Accountant\"}"));
    await new OpenAiCompatibleProvider().extractJobDescription("Accountant");
    expect(sentBody()).not.toHaveProperty("max_completion_tokens");
    expect(sentBody()).not.toHaveProperty("reasoning_effort");

    fetchMock.mockReset();
    env.AI_MAX_OUTPUT_TOKENS = 8192;
    env.AI_REASONING_EFFORT = "low";
    fetchMock.mockResolvedValueOnce(answer("{\"title\":\"Accountant\"}"));
    await new OpenAiCompatibleProvider().extractJobDescription("Accountant");
    expect(sentBody()).toMatchObject({ max_completion_tokens: 8192, reasoning_effort: "low" });
  });

  it("explains an answer that was cut off at the output limit", async () => {
    fetchMock.mockResolvedValueOnce(answer("{\"title\":", "length"));

    await expect(new OpenAiCompatibleProvider().extractJobDescription("Accountant")).rejects.toMatchObject({
      statusCode: 502,
      code: "AI_OUTPUT_CUT_OFF",
      message: expect.stringContaining("AI_MAX_OUTPUT_TOKENS")
    });
  });

  it("explains Groq's json_validate_failed and logs only the provider's error code", async () => {
    fetchMock.mockResolvedValueOnce(reply({
      error: { message: "Failed to validate JSON for org_123", type: "invalid_request_error", code: "json_validate_failed" }
    }, 400));

    await expect(new OpenAiCompatibleProvider().extractJobDescription("Accountant")).rejects.toMatchObject({ code: "AI_OUTPUT_CUT_OFF" });
    expect(console.warn).toHaveBeenCalledWith({ event: "ai_provider_error", status: 400, providerCode: "json_validate_failed", providerType: "invalid_request_error" });
  });

  it("reports a request that is too large for the provider's limits", async () => {
    fetchMock.mockResolvedValueOnce(reply({ error: { message: "Request too large", code: "rate_limit_exceeded" } }, 413));

    await expect(new OpenAiCompatibleProvider().extractJobDescription("Accountant")).rejects.toMatchObject({
      statusCode: 503,
      code: "AI_REQUEST_TOO_LARGE"
    });
  });

  it("sends the experience entry with resume context and asks for role-typical bullets", async () => {
    fetchMock.mockResolvedValueOnce(answer(JSON.stringify({
      suggestions: [{ text: "Prepared monthly financial statements for review.", rationale: "Confirm you prepared these." }],
      summary: "Keep only bullets that describe your own work."
    })));

    const result = await new OpenAiCompatibleProvider().suggestBuilderExperience({
      jobTitle: "Accountant",
      employer: "abc",
      current: false,
      existingBullets: ["Reconciled bank accounts."],
      resumeText: "Skills: Xero",
      industry: "Banking",
      experienceLevel: "Mid"
    });

    const [system, user] = sentBody().messages.map((message: { content: string }) => message.content);
    expect(system).toContain("commonly do");
    expect(system).not.toContain("return no suggestion");
    expect(JSON.parse(user)).toMatchObject({
      experienceEntry: { jobTitle: "Accountant", employer: "abc", tense: "past", existingBullets: ["Reconciled bank accounts."] },
      industry: "Banking",
      experienceLevel: "Mid",
      resume: "Skills: Xero"
    });
    expect(result.suggestions).toHaveLength(1);
  });
});
