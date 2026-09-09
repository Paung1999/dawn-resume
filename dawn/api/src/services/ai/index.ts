import { env } from "../../config/env";
import { MockResumeAiProvider } from "./mockProvider";
import { OpenAiCompatibleProvider } from "./openAiCompatibleProvider";

export const aiProvider: import("./types").ResumeAiProvider =
  env.AI_PROVIDER === "openai-compatible"
    ? new OpenAiCompatibleProvider()
    : new MockResumeAiProvider();

