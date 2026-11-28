import { env } from "../../config/env";
import { AppError } from "../../utils/errors";
import { z } from "zod";
import {
  aiBuilderSkillSuggestionsSchema,
  aiBuilderSummarySuggestionsSchema,
  aiBuilderExperienceSuggestionsSchema,
  aiAnalysisResultSchema,
  aiResumeHealthResultSchema,
  aiResumeImportSchema,
  aiKeywordBulletsSchema,
  aiCoverLetterSchema,
  type CoverLetterInput,
  type ResumeImportInput,
  type KeywordBulletsInput,
  type BuilderAssistanceInput,
  type BuilderExperienceAssistanceInput,
  type AnalysisInput,
  type JobExtraction,
  type ResumeAiProvider,
  type ResumeHealthInput
} from "./types";

type ChatCompletionResponse = {
  choices?: Array<{ message?: { content?: string | null }; finish_reason?: string | null }>;
};

const OUTPUT_LIMIT_HINT = "If the model is a reasoning model, raise AI_MAX_OUTPUT_TOKENS or set AI_REASONING_EFFORT=low.";

function jsonContent(response: ChatCompletionResponse) {
  if (response.choices?.[0]?.finish_reason === "length") {
    throw new AppError(502, "AI_OUTPUT_CUT_OFF", `The AI provider's answer was cut off before it finished. ${OUTPUT_LIMIT_HINT}`);
  }
  const content = response.choices?.[0]?.message?.content;
  if (!content) throw new AppError(502, "AI_EMPTY_RESPONSE", "The AI provider returned an empty response.");
  try {
    return JSON.parse(content);
  } catch {
    throw new AppError(502, "AI_INVALID_RESPONSE", "The AI provider returned invalid structured output.");
  }
}

function parseProviderOutput<T>(schema: z.ZodType<T>, output: unknown, message: string) {
  try {
    return schema.parse(output);
  } catch {
    throw new AppError(502, "AI_INVALID_OUTPUT", message);
  }
}

export class OpenAiCompatibleProvider implements ResumeAiProvider {
  private async complete(system: string, user: string) {
    if (!env.AI_API_KEY || !env.AI_MODEL) {
      throw new AppError(503, "AI_NOT_CONFIGURED", "The AI provider is not configured.");
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), env.AI_TIMEOUT_MS);

    try {
      const response = await fetch(env.AI_BASE_URL.replace(/\/$/, "") + "/chat/completions", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: "Bearer " + env.AI_API_KEY
        },
        body: JSON.stringify({
          model: env.AI_MODEL,
          temperature: 0.1,
          ...(env.AI_MAX_OUTPUT_TOKENS ? { max_completion_tokens: env.AI_MAX_OUTPUT_TOKENS } : {}),
          ...(env.AI_REASONING_EFFORT ? { reasoning_effort: env.AI_REASONING_EFFORT } : {}),
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: system },
            { role: "user", content: user }
          ]
        }),
        signal: controller.signal
      });

      if (!response.ok) {
        // Only the provider's error code and type are logged; its message can echo request details.
        const failure = await response.json().catch(() => null) as { error?: { code?: unknown; type?: unknown } } | null;
        const providerCode = typeof failure?.error?.code === "string" ? failure.error.code : undefined;
        const providerType = typeof failure?.error?.type === "string" ? failure.error.type : undefined;
        console.warn({ event: "ai_provider_error", status: response.status, providerCode, providerType });

        if (response.status === 401 || response.status === 403) {
          throw new AppError(503, "AI_AUTH_FAILED", "The AI provider credentials were rejected. Check AI_API_KEY.");
        }
        if (response.status === 404) {
          throw new AppError(503, "AI_ENDPOINT_NOT_FOUND", "The AI provider endpoint or model was not found. Check AI_BASE_URL and AI_MODEL.");
        }
        if (response.status === 429) {
          throw new AppError(503, "AI_RATE_LIMITED", "The AI provider is temporarily rate-limiting requests. Try again shortly.");
        }
        if (response.status === 413) {
          throw new AppError(503, "AI_REQUEST_TOO_LARGE", "The request is larger than the AI provider allows for this model or plan.");
        }
        // Groq returns this when the model stops before its JSON is complete.
        if (providerCode === "json_validate_failed") {
          throw new AppError(502, "AI_OUTPUT_CUT_OFF", `The AI provider could not finish a valid answer. ${OUTPUT_LIMIT_HINT}`);
        }
        throw new AppError(502, "AI_PROVIDER_ERROR", "The AI provider rejected the request. Check the provider configuration.");
      }

      return jsonContent(await response.json() as ChatCompletionResponse);
    } catch (error) {
      if (error instanceof AppError) throw error;
      if (typeof error === "object" && error !== null && "name" in error && error.name === "AbortError") {
        throw new AppError(504, "AI_TIMEOUT", "The AI provider took too long to respond. Try again shortly.");
      }
      throw new AppError(502, "AI_UNAVAILABLE", "The AI provider could not be reached. Check the API host and network connection.");
    } finally {
      clearTimeout(timeout);
    }
  }

  async extractJobDescription(input: string): Promise<JobExtraction> {
    const output = await this.complete(
      "Extract job-description metadata. Return only JSON with title, company, location, seniority, skills, responsibilities, and qualifications. Do not invent values.",
      input
    );
    const result = output as Partial<JobExtraction>;
    return {
      title: typeof result.title === "string" ? result.title : undefined,
      company: typeof result.company === "string" ? result.company : undefined,
      location: typeof result.location === "string" ? result.location : undefined,
      seniority: typeof result.seniority === "string" ? result.seniority : undefined,
      skills: Array.isArray(result.skills) ? result.skills.filter((v): v is string => typeof v === "string").slice(0, 100) : [],
      responsibilities: Array.isArray(result.responsibilities) ? result.responsibilities.filter((v): v is string => typeof v === "string").slice(0, 100) : [],
      qualifications: Array.isArray(result.qualifications) ? result.qualifications.filter((v): v is string => typeof v === "string").slice(0, 100) : []
    };
  }

  async analyzeResume(input: AnalysisInput) {
    const output = await this.complete(
      [
        "You are dawn, an ATS resume analyst.",
        "Analyze the resume only against the supplied job description.",
        "Never invent employment, education, skills, or achievements.",
        "Return only JSON matching the requested schema.",
        "Recommendations must be actionable and must identify the affected section."
      ].join(" "),
      JSON.stringify({
        resume: input.resumeText,
        jobDescription: input.jobDescriptionText,
        deterministicSignals: input.deterministicSignals,
        outputSchema: {
          score: "integer 0-100",
          summary: "string",
          matchedKeywords: "string[]",
          missingKeywords: "string[]",
          breakdown: {
            keywordAlignment: "integer 0-100",
            skillsEvidence: "integer 0-100",
            achievementsClarity: "integer 0-100",
            structureReadability: "integer 0-100",
            jobCoverage: "integer 0-100"
          },
          recommendations: [{
            id: "string",
            severity: "low|medium|high",
            section: "string",
            title: "string",
            explanation: "string",
            suggestedAction: "string"
          }]
        }
      })
    );

    return aiAnalysisResultSchema.parse(output);
  }

  async analyzeResumeHealth(input: ResumeHealthInput) {
    const output = await this.complete(
      [
        "You are dawn, a resume-health analyst.",
        "Analyze only the supplied resume and deterministic signals.",
        "Never invent employment, education, skills, metrics, or achievements.",
        "Return only JSON matching the requested schema.",
        "Every evidence item must quote or closely preserve text from the resume.",
        "Use needsReview when a finding is ambiguous."
      ].join(" "),
      JSON.stringify({
        resume: input.resumeText,
        deterministicSignals: input.deterministicSignals,
        outputSchema: {
          score: "integer 0-100",
          summary: "string",
          achievements: [{ text: "resume evidence", section: "optional string", confidence: "number 0-1" }],
          softSkills: [{ text: "resume evidence", section: "optional string", confidence: "number 0-1" }],
          hardSkills: [{ text: "resume evidence", section: "optional string", confidence: "number 0-1" }],
          findings: [{
            id: "string",
            severity: "low|medium|high",
            section: "string",
            title: "string",
            explanation: "string",
            suggestedAction: "string",
            evidence: [{ text: "resume evidence", section: "optional string", confidence: "number 0-1" }],
            needsReview: "boolean"
          }],
          needsReview: "boolean"
        }
      })
    );

    return aiResumeHealthResultSchema.parse(output);
  }

  async suggestBuilderSkills(input: BuilderAssistanceInput) {
    const output = await this.complete(
      [
        "You are dawn's resume-building assistant.",
        "Suggest up to 12 skills that may be relevant to the user's target role, industry, and experience level.",
        "These are suggestions only, not claims that the user has the skills.",
        "Do not say a skill is required, guarantee an ATS result, or invent facts about the user.",
        "Return only JSON matching the requested schema."
      ].join(" "),
      JSON.stringify({
        resume: input.resumeText,
        targetRole: input.targetRole,
        industry: input.industry,
        experienceLevel: input.experienceLevel,
        outputSchema: {
          suggestions: [{
            name: "string",
            category: "optional string",
            rationale: "short string explaining why this is worth considering"
          }],
          summary: "short string explaining that every suggestion requires user review"
        }
      })
    );

    return parseProviderOutput(
      aiBuilderSkillSuggestionsSchema,
      output,
      "The AI provider returned invalid skill suggestions."
    );
  }

  async generateBuilderSummarySuggestions(input: BuilderAssistanceInput) {
    const output = await this.complete(
      [
        "You are dawn's resume-building assistant.",
        "Draft up to three concise professional summaries, with no more than three sentences each, using only facts and themes present in the supplied resume.",
        "The target role, industry, and experience level are presentation context, not permission to invent experience or seniority.",
        "Never add employers, degrees, skills, seniority, metrics, achievements, or outcomes that are not supported by the resume.",
        "Use implied first person: do not use first-person or third-person pronouns, and do not include the person's name anywhere.",
        "Avoid generic filler adjectives, including seasoned, hardworking, results-driven, motivated, passionate, dedicated, dynamic, enthusiastic, and proactive.",
        "Never include bracketed or braced placeholders, XX%, TBD, or lorem. Omit a draft if the supplied facts are insufficient.",
        "Do not make unsupported measurable claims. Return only JSON matching the requested schema."
      ].join(" "),
      JSON.stringify({
        resume: input.resumeText,
        targetRole: input.targetRole,
        industry: input.industry,
        experienceLevel: input.experienceLevel,
        outputSchema: {
          drafts: [{
            title: "short focus label",
            text: "20-900 character summary draft",
            rationale: "short string explaining the draft's focus"
          }]
        }
      })
    );

    return parseProviderOutput(
      aiBuilderSummarySuggestionsSchema,
      output,
      "The AI provider returned invalid summary suggestions."
    );
  }

  async suggestBuilderExperience(input: BuilderExperienceAssistanceInput) {
    const jobTitle = input.jobTitle?.trim().slice(0, 120) || undefined;
    const employer = input.employer?.trim().slice(0, 120) || undefined;
    const output = await this.complete(
      [
        "You are dawn's resume-building assistant.",
        "Suggest three to five achievement bullet drafts for the supplied experience entry. The user reviews each one and adds only the ones that are true for them.",
        "Base each bullet on work that people with this job title commonly do, shaped by the industry, experience level, employment type, and anything relevant in the supplied resume.",
        "Prefer duties that match skills or tools already named in the resume. Do not repeat or closely reword the entry's existing bullets.",
        "Start each bullet with a strong action verb written in the entry's tense (past or present). Vary the openings and keep each bullet to one sentence.",
        "Do not invent numbers, percentages, money amounts, team sizes, tool or software names, client names, or outcomes that are not in the supplied resume.",
        "Do not insert the employer, job title, location, or dates in bullet text, and do not use personal pronouns.",
        "Never use bracketed or braced placeholders, XX%, TBD, or lorem.",
        "In each rationale, say briefly what the user should confirm before adding it.",
        "Return an empty suggestions list only when no job title is supplied. Return only JSON matching the requested schema."
      ].join(" "),
      JSON.stringify({
        experienceEntry: {
          jobTitle,
          employer,
          employmentType: input.employmentType || undefined,
          tense: input.current ? "present" : "past",
          existingBullets: input.existingBullets?.length ? input.existingBullets : undefined
        },
        industry: input.industry,
        experienceLevel: input.experienceLevel,
        resume: input.resumeText,
        outputSchema: {
          suggestions: [{ text: "20-280 character bullet draft", rationale: "short note on what to confirm" }],
          summary: "one short sentence reminding the user to keep only bullets that describe their own work"
        }
      })
    );
    return parseProviderOutput(aiBuilderExperienceSuggestionsSchema, output, "The AI provider returned invalid experience suggestions.");
  }

  async structureResumeImport(input: ResumeImportInput) {
    const output = await this.complete(
      [
        "You are dawn's resume importer.",
        "Sort the supplied resume text into the requested sections.",
        "Copy every value exactly as it is written in the resume: same words, same spelling, same dates.",
        "Never rephrase, summarize, translate, correct, or add anything. Leave a field null when the resume does not state it.",
        "Each experience entry is one job: put its achievement or duty lines in bullets, one line per bullet.",
        "For a project, list the tools written beside or under its name in technologies, and its first link in url.",
        "Return only JSON matching the requested schema."
      ].join(" "),
      JSON.stringify({
        resume: input.resumeText.slice(0, 20000),
        outputSchema: {
          contact: { name: "string|null", headline: "string|null", location: "string|null", phone: "string|null", email: "string|null", links: [{ label: "string|null", url: "string|null" }] },
          summary: "string|null",
          experience: [{ title: "string|null", employer: "string|null", location: "string|null", startDate: "string|null", endDate: "string|null", current: "boolean|null", bullets: ["string"] }],
          education: [{ degree: "string|null", fieldOfStudy: "string|null", institution: "string|null", location: "string|null", startDate: "string|null", endDate: "string|null", details: "string|null" }],
          skills: [{ category: "string|null", items: ["string"] }],
          projects: [{ name: "string|null", role: "string|null", url: "string|null", technologies: ["string"], bullets: ["string"] }],
          certifications: [{ name: "string|null", issuer: "string|null", issueDate: "string|null" }],
          awards: [{ title: "string|null", issuer: "string|null", date: "string|null", description: "string|null" }],
          languages: [{ language: "string|null", proficiency: "string|null" }]
        }
      })
    );
    // Parsed directly: this schema turns nulls into undefined, so its output type differs from its input type.
    const parsed = aiResumeImportSchema.safeParse(output);
    if (!parsed.success) throw new AppError(502, "AI_INVALID_OUTPUT", "The AI provider returned an invalid resume structure.");
    return parsed.data;
  }

  async draftCoverLetter(input: CoverLetterInput) {
    const output = await this.complete(
      [
        "You are dawn's cover letter assistant.",
        "Write the body of a short cover letter: 3 or 4 paragraphs, each 1 to 3 sentences, in plain text.",
        "Do not include a greeting, a sign-off, a date, an address, or the person's name.",
        "Use only facts written in the resume: its roles, employers, skills, education, and results, with their exact numbers.",
        "Never add numbers, tools, software, employers, clients, schools, certifications, or achievements that are not in the resume.",
        "You may name the job title and the company. Do not claim experience with anything the job asks for unless the resume shows it.",
        "Write in the first person, specific and plain. Avoid filler such as passionate, results-driven, dynamic, or synergy. No placeholders.",
        "Return only JSON matching the requested schema."
      ].join(" "),
      JSON.stringify({
        resume: input.resumeText.slice(0, 20000),
        jobTitle: input.jobTitle,
        company: input.company,
        jobDescription: input.jobText.slice(0, 12000),
        keywordsTheResumeAlreadyShows: input.matchedKeywords,
        outputSchema: { paragraphs: ["string"] }
      })
    );
    const parsed = aiCoverLetterSchema.safeParse(output);
    if (!parsed.success) throw new AppError(502, "AI_INVALID_OUTPUT", "The AI provider returned an invalid cover letter.");
    return parsed.data;
  }

  async suggestKeywordBullets(input: KeywordBulletsInput) {
    const output = await this.complete(
      [
        "You are dawn's resume tailoring assistant.",
        "For each job keyword, find an existing resume bullet that already describes that kind of work, and reword it so it uses the keyword.",
        "Keep every fact the same. Never add numbers, percentages, money, tools, software, employers, clients, certifications, or outcomes that are not already in the bullet.",
        "Change as few words as possible. Skip a keyword when no bullet truly describes it; returning no suggestions is fine.",
        "Return only JSON matching the requested schema, using the bullet's ref exactly as given."
      ].join(" "),
      JSON.stringify({
        jobTitle: input.jobTitle,
        keywords: input.keywords,
        bullets: input.bullets,
        outputSchema: { suggestions: [{ keyword: "one of the keywords", ref: "the bullet's ref", text: "the reworded bullet" }] }
      })
    );
    const parsed = aiKeywordBulletsSchema.safeParse(output);
    if (!parsed.success) throw new AppError(502, "AI_INVALID_OUTPUT", "The AI provider returned invalid tailoring suggestions.");
    return parsed.data;
  }
}
