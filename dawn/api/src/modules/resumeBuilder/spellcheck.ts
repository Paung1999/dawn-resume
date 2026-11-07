import { z } from "zod";
import { env } from "../../config/env";
import { AppError } from "../../utils/errors";

export const spellcheckRequestSchema = z.object({
  language: z.enum(["en-US", "en-GB"]),
  fields: z.array(z.object({
    id: z.string().min(1).max(120),
    text: z.string().max(2000)
  }).strict()).max(100)
}).strict();

const languageToolResponseSchema = z.object({
  matches: z.array(z.object({
    offset: z.number().int().nonnegative(),
    length: z.number().int().nonnegative(),
    message: z.string(),
    rule: z.object({ id: z.string() }).passthrough(),
    replacements: z.array(z.object({ value: z.string() }).passthrough()).default([])
  }).passthrough()).default([])
}).passthrough();

export type SpellcheckRequest = z.infer<typeof spellcheckRequestSchema>;

export type LanguageToolMatch = {
  offset: number;
  length: number;
  message: string;
  ruleId: string;
  replacements: string[];
};

const unavailableMessage = "Spelling and grammar checking is temporarily unavailable. Try again shortly.";

function unavailableError() {
  return new AppError(503, "SPELLCHECK_UNAVAILABLE", unavailableMessage);
}

function getLanguageToolEndpoint() {
  const baseUrl = new URL(env.LANGUAGETOOL_URL);
  const hostname = baseUrl.hostname.toLowerCase();
  if (hostname === "languagetool.org" || hostname.endsWith(".languagetool.org")) {
    throw unavailableError();
  }
  return `${baseUrl.toString().replace(/\/$/, "")}/v2/check`;
}

export async function checkLanguageTool(
  text: string,
  language: SpellcheckRequest["language"],
  fetchImpl: typeof fetch = fetch
): Promise<LanguageToolMatch[]> {
  let endpoint: string;
  try {
    endpoint = getLanguageToolEndpoint();
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw unavailableError();
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.LANGUAGETOOL_TIMEOUT_MS);

  try {
    const response = await fetchImpl(endpoint, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ text, language }).toString(),
      signal: controller.signal
    });

    if (!response.ok) throw unavailableError();

    const parsed = languageToolResponseSchema.safeParse(await response.json());
    if (!parsed.success) throw unavailableError();

    return parsed.data.matches.map((match) => ({
      offset: match.offset,
      length: match.length,
      message: match.message,
      ruleId: match.rule.id,
      replacements: match.replacements.slice(0, 3).map((replacement) => replacement.value)
    }));
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw unavailableError();
  } finally {
    clearTimeout(timeout);
  }
}

