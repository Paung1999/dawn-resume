import { AppError } from "../../utils/errors";
import {
  aiBuilderSkillSuggestionsSchema,
  aiBuilderSummarySuggestionsSchema,
  aiBuilderExperienceSuggestionsSchema,
  type AiBuilderSkillSuggestions,
  type AiBuilderSummarySuggestions,
  type AiBuilderExperienceSuggestions,
  type BuilderAssistanceInput,
  type BuilderExperienceAssistanceInput
} from "../../services/ai/types";
import type { ResumeContent } from "./schema";
import { validateResume } from "./validation";

function uniqueBy<T>(values: T[], key: (value: T) => string) {
  const seen = new Set<string>();
  return values.filter((value) => {
    const normalized = key(value).trim().toLowerCase();
    if (!normalized || seen.has(normalized)) return false;
    seen.add(normalized);
    return true;
  });
}

function addServerIds<T>(values: T[], prefix: string) {
  return values.map((value, index) => ({ id: `${prefix}-${index + 1}`, ...value }));
}

function numberTokens(value: string) {
  return value.match(/\b\d+(?:[.,]\d+)?%?\b/g) ?? [];
}

function hasUnsupportedMetrics(draft: string, input: BuilderAssistanceInput) {
  const known = new Set(numberTokens(`${input.resumeText} ${input.targetRole ?? ""} ${input.industry ?? ""}`));
  return numberTokens(draft).some((token) => !known.has(token));
}

function suggestionContent(patch: Partial<ResumeContent>): ResumeContent {
  return {
    contact: { name: "" },
    summary: "",
    education: [],
    experience: [],
    skills: [],
    projects: [],
    certifications: [],
    awards: [],
    languages: [],
    customSections: [],
    ...patch
  };
}

function passesResumeValidation(content: ResumeContent) {
  return validateResume(content).length === 0;
}

function sentenceCount(text: string) {
  return text.split(/(?<=[.!?])\s+/).map((sentence) => sentence.trim()).filter(Boolean).length;
}

function containsName(text: string, name: string) {
  const normalizedName = name.trim();
  if (!normalizedName) return false;
  const escapedName = normalizedName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escapedName}\\b`, "i").test(text);
}

function containsPersonalPronoun(text: string) {
  return /\b(?:i|me|my|mine|we|us|our|ours|you|your|yours|he|she|him|his|her|they|them|their|theirs)\b/i.test(text);
}

export function normalizeBuilderSkillSuggestions(
  output: unknown,
  input: BuilderAssistanceInput
): AiBuilderSkillSuggestions {
  try {
    const parsed = aiBuilderSkillSuggestionsSchema.parse(output);
    const existingSkills = new Set(
      input.resumeText
        .split(/[^a-zA-Z0-9+#.-]+/)
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean)
    );
    const suggestions = uniqueBy(
      parsed.suggestions.filter((suggestion) => !existingSkills.has(suggestion.name.toLowerCase())
        && passesResumeValidation(suggestionContent({ skills: [{ id: "ai-suggestion", category: "Suggestion", items: [suggestion.name] }] }))),
      (suggestion) => suggestion.name
    ).slice(0, 12);

    return {
      suggestions: addServerIds(suggestions, "skill-suggestion"),
      summary: parsed.summary,
      reviewRequired: true
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(502, "AI_INVALID_OUTPUT", "The AI provider returned invalid skill suggestions.");
  }
}

export function normalizeBuilderSummarySuggestions(
  output: unknown,
  input: BuilderAssistanceInput
): AiBuilderSummarySuggestions {
  try {
    const parsed = aiBuilderSummarySuggestionsSchema.parse(output);
    const personName = input.personName ?? input.resumeText.split(/\r?\n/).map((line) => line.trim()).find(Boolean) ?? "";
    const drafts = uniqueBy(parsed.drafts, (draft) => draft.text).filter((draft) => {
      if (sentenceCount(draft.text) > 3 || containsPersonalPronoun(draft.text) || containsName(draft.text, personName) || hasUnsupportedMetrics(draft.text, input)) return false;
      return passesResumeValidation(suggestionContent({ contact: { name: personName }, summary: draft.text }));
    });

    return {
      drafts: addServerIds(drafts.slice(0, 3), "summary-draft"),
      reviewRequired: true
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(502, "AI_INVALID_OUTPUT", "The AI provider returned invalid summary suggestions.");
  }
}

export function normalizeBuilderExperienceSuggestions(output: unknown, input: BuilderExperienceAssistanceInput = {}): AiBuilderExperienceSuggestions {
  try {
    const parsed = aiBuilderExperienceSuggestionsSchema.parse(output);
    const existingBullets = (input.existingBullets ?? []).filter((bullet) => bullet.trim());
    // Existing bullets go first so a suggestion that repeats one is reported as the duplicate.
    const content = suggestionContent({ experience: [{ id: "ai-experience", title: input.jobTitle, employer: input.employer, current: true, bullets: [...existingBullets, ...parsed.suggestions.map(({ text }) => text)] }] });
    const rejectedIndexes = new Set(validateResume(content)
      .filter((issue) => issue.location.field.startsWith("bullets["))
      .map((issue) => Number(issue.location.field.match(/\[(\d+)\]/)?.[1]) - existingBullets.length));
    const known = new Set(numberTokens([input.resumeText, input.jobTitle, input.employer, input.employmentType, ...existingBullets].filter(Boolean).join(" ")));
    const suggestions = parsed.suggestions.filter(({ text }, index) => !rejectedIndexes.has(index)
      && numberTokens(text).every((token) => known.has(token))
      && passesResumeValidation(suggestionContent({ experience: [{ id: "ai-experience", title: input.jobTitle, employer: input.employer, current: true, bullets: [text] }] })));
    return { ...parsed, suggestions, reviewRequired: true };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(502, "AI_INVALID_OUTPUT", "The AI provider returned invalid experience suggestions.");
  }
}
