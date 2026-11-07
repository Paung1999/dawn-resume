import type { Request, Response } from "express";
import { afterEach, describe, expect, it, vi } from "vitest";
import { authenticate } from "../src/middleware/auth";
import { prisma } from "../src/db";
import { blankResumeContent, defaultResumeLayout } from "../src/modules/resumeBuilder/schema";
import { spellcheckHandler } from "../src/modules/resumeBuilder/routes";
import { checkLanguageTool } from "../src/modules/resumeBuilder/spellcheck";
import { assertSpellcheckRateLimit } from "../src/modules/resumeBuilder/spellcheckRateLimit";
import { toSafeError } from "../src/utils/errors";

afterEach(() => {
  vi.restoreAllMocks();
});

async function invokeSpellcheck(userId: string, body: unknown) {
  return new Promise<{ body?: unknown; error?: unknown }>((resolve) => {
    const request = {
      userId,
      ip: "127.0.0.1",
      params: { resumeId: "resume-1" },
      body
    } as unknown as Request;
    const response = {
      json: (value: unknown) => resolve({ body: value })
    } as unknown as Response;

    spellcheckHandler(request, response, (error) => resolve({ error }));
  });
}

describe("LanguageTool spellcheck client", () => {
  it("maps provider matches and limits replacements", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response(JSON.stringify({
      matches: [{
        offset: 0,
        length: 3,
        message: "Possible spelling mistake found.",
        rule: { id: "MORFOLOGIK_RULE_EN_US" },
        replacements: [{ value: "the" }, { value: "ten" }, { value: "tea" }, { value: "tee" }]
      }]
    }), { status: 200, headers: { "content-type": "application/json" } }));

    const matches = await checkLanguageTool("teh", "en-US", fetchMock);

    expect(matches).toEqual([{
      offset: 0,
      length: 3,
      message: "Possible spelling mistake found.",
      ruleId: "MORFOLOGIK_RULE_EN_US",
      replacements: ["the", "ten", "tea"]
    }]);
    const requestInit = fetchMock.mock.calls[0]?.[1];
    expect(requestInit?.method).toBe("POST");
    expect(requestInit?.headers).toEqual({ "content-type": "application/x-www-form-urlencoded" });
    expect(new URLSearchParams(String(requestInit?.body)).get("text")).toBe("teh");
    expect(new URLSearchParams(String(requestInit?.body)).get("language")).toBe("en-US");
  });

  it("hides provider failures behind the recoverable unavailable error", async () => {
    await expect(checkLanguageTool("teh", "en-US", async () => {
      throw new Error("provider response contains internal details");
    })).rejects.toMatchObject({
      statusCode: 503,
      code: "SPELLCHECK_UNAVAILABLE",
      message: "Spelling and grammar checking is temporarily unavailable. Try again shortly."
    });
  });
});

describe("POST /v1/resumes/:resumeId/spellcheck", () => {
  it("rejects unauthenticated requests", () => {
    const next = vi.fn();
    authenticate({ header: () => undefined } as unknown as Request, {} as Response, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({
      statusCode: 401,
      code: "UNAUTHORIZED"
    }));
  });

  it("rejects a resume the caller does not own", async () => {
    vi.spyOn(prisma.resume, "findFirst").mockResolvedValue(null);

    const response = await invokeSpellcheck("not-the-owner", { language: "en-US", fields: [] });

    expect(response.error).toMatchObject({ statusCode: 404, code: "RESUME_NOT_FOUND" });
  });

  it("validates field limits and returns normalized issues", async () => {
    const ownedResume = {
      id: "resume-1",
      userId: "owner-1",
      sourceType: "BUILDER",
      archivedAt: null,
      contentJson: blankResumeContent,
      layoutJson: defaultResumeLayout
    };
    vi.spyOn(prisma.resume, "findFirst").mockResolvedValue(ownedResume as never);

    const invalidResponse = await invokeSpellcheck("owner-1", {
      language: "en-US",
      fields: Array.from({ length: 101 }, (_, index) => ({ id: `field-${index}`, text: "text" }))
    });
    expect(toSafeError(invalidResponse.error)).toMatchObject({ statusCode: 400, code: "VALIDATION_ERROR" });

    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({
      matches: [{
        offset: 1,
        length: 2,
        message: "Check this phrase.",
        rule: { id: "EXAMPLE_RULE" },
        replacements: [{ value: "one" }]
      }]
    }), { status: 200, headers: { "content-type": "application/json" } }));

    const response = await invokeSpellcheck("owner-1", {
      language: "en-GB",
      fields: [{ id: "summary", text: "A text" }, { id: "headline", text: "Another text" }]
    });

    expect(response.body).toEqual({
      issues: [
        { fieldId: "summary", offset: 1, length: 2, message: "Check this phrase.", ruleId: "EXAMPLE_RULE", replacements: ["one"] },
        { fieldId: "headline", offset: 1, length: 2, message: "Check this phrase.", ruleId: "EXAMPLE_RULE", replacements: ["one"] }
      ]
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("rate limits repeated checks for the same user and IP", () => {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      assertSpellcheckRateLimit("rate-limit-test", "127.0.0.2");
    }

    expect(() => assertSpellcheckRateLimit("rate-limit-test", "127.0.0.2")).toThrowError(expect.objectContaining({
      statusCode: 429,
      code: "SPELLCHECK_RATE_LIMITED"
    }));
  });
});

