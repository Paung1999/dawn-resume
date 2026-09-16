import { env } from "../../config/env";
import { AppError } from "../../utils/errors";
import {
  aiAnalysisResultSchema,
  aiResumeHealthResultSchema,
  type AnalysisInput,
  type JobExtraction,
  type ResumeAiProvider,
  type ResumeHealthInput,
  structuredResumeSchema
} from "./types";

type ChatCompletionResponse = {
  choices?: Array<{ message?: { content?: string | null } }>;
};

function jsonContent(response: ChatCompletionResponse) {
  const content = response.choices?.[0]?.message?.content;
  if (!content) throw new AppError(502, "AI_EMPTY_RESPONSE", "The AI provider returned an empty response.");
  try {
    return JSON.parse(content);
  } catch {
    throw new AppError(502, "AI_INVALID_RESPONSE", "The AI provider returned invalid structured output.");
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
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: system },
            { role: "user", content: user }
          ]
        }),
        signal: controller.signal
      });

      if (!response.ok) {
        throw new AppError(502, "AI_PROVIDER_ERROR", "The AI provider rejected the analysis request.");
      }

      return jsonContent(await response.json() as ChatCompletionResponse);
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError(502, "AI_UNAVAILABLE", "The AI provider could not be reached.");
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

  async extractResume(input: string) {
    const output = await this.complete(
      [
        "You are dawn, a resume information extractor.",
        "Extract only facts explicitly present in the supplied resume text.",
        "Do not invent, rewrite, or improve employment, education, skills, dates, metrics, or contact details.",
        "Return only JSON matching the requested structured resume schema.",
        "Use empty strings or empty arrays when a field is not supported by the source text."
      ].join(" "),
      JSON.stringify({
        resume: input,
        outputSchema: {
          contact: { name: "string", headline: "string", email: "string", phone: "string", location: "string", website: "string", linkedin: "string", github: "string" },
          summary: "string",
          experience: [{ company: "string", title: "string", location: "string", startDate: "string", endDate: "string", current: "boolean", bullets: "string[]" }],
          education: [{ school: "string", degree: "string", location: "string", startDate: "string", endDate: "string", details: "string" }],
          skills: [{ category: "string", items: "string[]" }],
          projects: [{ name: "string", description: "string", link: "string", bullets: "string[]" }],
          certifications: "string[]",
          awards: "string[]",
          languages: "string[]",
          customSections: "object[]"
        }
      })
    );

    return structuredResumeSchema.parse(output);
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
}
