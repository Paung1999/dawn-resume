import {
  aiAnalysisResultSchema,
  aiResumeHealthResultSchema,
  aiResumeImportSchema,
  type AiResumeImport,
  type ResumeImportInput,
  type AiKeywordBullets,
  type KeywordBulletsInput,
  type AiCoverLetter,
  type CoverLetterInput,
  type BuilderAssistanceInput,
  type BuilderExperienceAssistanceInput,
  type AnalysisInput,
  type JobExtraction,
  type ResumeAiProvider,
  type ResumeHealthInput
} from "./types";

export class MockResumeAiProvider implements ResumeAiProvider {
  async extractJobDescription(input: string): Promise<JobExtraction> {
    return {
      title: input.match(/(?:title|role|position)\s*:\s*([^\n]+)/i)?.[1]?.trim(),
      company: input.match(/(?:company|employer)\s*:\s*([^\n]+)/i)?.[1]?.trim(),
      skills: [],
      responsibilities: [],
      qualifications: []
    };
  }

  async analyzeResume(input: AnalysisInput) {
    const signals = input.deterministicSignals;
    // The fixture has no judgement of its own, so it repeats dawn's rule-based scores. A fallback
    // keeps it usable when a caller does not supply them.
    const checks = Object.values(signals.sectionChecks);
    const sectionScore = Math.round(
      checks.filter(Boolean).length / Math.max(checks.length, 1) * 100
    );
    const keywordScore = Math.round(
      signals.matchedKeywords.length /
      Math.max(signals.matchedKeywords.length + signals.missingKeywords.length, 1) * 100
    );
    const breakdown = signals.deterministicBreakdown ?? {
      keywordAlignment: keywordScore,
      skillsEvidence: keywordScore,
      achievementsClarity: 0,
      structureReadability: sectionScore,
      jobCoverage: keywordScore
    };
    const score = signals.deterministicScore ?? Math.round(
      breakdown.keywordAlignment * 0.35 + breakdown.skillsEvidence * 0.2 + breakdown.achievementsClarity * 0.15 +
      breakdown.structureReadability * 0.15 + breakdown.jobCoverage * 0.15
    );
    const requiredMissing = signals.requiredMissingKeywords ?? [];
    const otherMissing = signals.missingKeywords.filter((keyword) => !requiredMissing.includes(keyword));

    return aiAnalysisResultSchema.parse({
      score,
      summary: "This local AI fixture analyzed the resume against the supplied job description using the same structured contract as a real provider.",
      matchedKeywords: signals.matchedKeywords.slice(0, 40),
      missingKeywords: signals.missingKeywords.slice(0, 40),
      breakdown,
      recommendations: [
        ...(requiredMissing.length > 0 ? [{
          id: "missing-required-keywords",
          severity: "high",
          section: "Skills and experience",
          title: "Add evidence for required job keywords",
          explanation: "The job lists " + requiredMissing.slice(0, 5).join(", ") + " as required, but the resume does not clearly mention them.",
          suggestedAction: "Only add these terms when they are truthful and supported by your experience."
        }] : []),
        ...(otherMissing.length > 0 ? [{
          id: "missing-keywords",
          severity: requiredMissing.length > 0 ? "medium" : "high",
          section: "Skills and experience",
          title: "Add evidence for missing job keywords",
          explanation: "The job description includes " + otherMissing.slice(0, 5).join(", ") + ", but the resume does not clearly mention them.",
          suggestedAction: "Only add these terms when they are truthful and supported by your experience."
        }] : []),
        ...(breakdown.achievementsClarity < 50 ? [{
          id: "weak-achievements",
          severity: "medium",
          section: "Experience",
          title: "Show results in your experience bullets",
          explanation: "Few experience bullets start with an action verb or include a measurable result.",
          suggestedAction: "Start bullets with what you did and add a truthful number, such as time saved, volume handled, or percentage improved."
        }] : []),
        ...(signals.sectionChecks.summary === false ? [{
          id: "missing-summary",
          severity: "medium",
          section: "Professional summary",
          title: "Add a professional summary",
          explanation: "A concise summary helps the reader understand the target role and experience level.",
          suggestedAction: "Add two or three lines tailored to this job."
        }] : [])
      ]
    });
  }

  async analyzeResumeHealth(input: ResumeHealthInput) {
    const semantic = input.deterministicSignals.semanticAnalysis;
    const data = input.deterministicSignals.dataIdentification;
    const toEvidence = (value: unknown) => Array.isArray(value)
      ? value.filter((item): item is string => typeof item === "string").slice(0, 50).map((text) => ({
          text,
          confidence: 0.95
        }))
      : [];
    const achievements = toEvidence(semantic.achievementEvidence);
    const softSkills = toEvidence(semantic.softSkillEvidence);
    const hardSkills = toEvidence(semantic.hardSkillEvidence);
    const baseScore = typeof semantic.baseScore === "number" ? semantic.baseScore : 60;
    const findings = [];

    if (achievements.length < 3) {
      findings.push({
        id: "few-measurable-achievements",
        severity: "high" as const,
        section: "Semantic Analysis",
        title: "Add more measurable achievements",
        explanation: "The resume contains limited evidence of outcomes that can be measured.",
        suggestedAction: "Add results using percentages, time saved, revenue, volume, scale, or other truthful measures.",
        evidence: achievements,
        needsReview: false
      });
    }
    if (data.emailDetected !== true || data.phoneDetected !== true) {
      findings.push({
        id: "contact-data-review",
        severity: "medium" as const,
        section: "Data Identification",
        title: "Review contact information",
        explanation: "One or more core contact fields were not detected confidently.",
        suggestedAction: "Confirm that your email address and phone number are visible plain text near your name.",
        evidence: [],
        needsReview: true
      });
    }

    return aiResumeHealthResultSchema.parse({
      score: Math.max(0, Math.min(100, Math.round(baseScore))),
      summary: "This local AI fixture reviewed the resume's meaning and evidence using the same structured contract as a real provider.",
      achievements,
      softSkills,
      hardSkills,
      findings: findings.slice(0, 30),
      needsReview: findings.some((finding) => finding.needsReview)
    });
  }

  async suggestBuilderSkills(input: BuilderAssistanceInput) {
    const role = input.targetRole?.toLowerCase() ?? "";
    const suggestions = role.includes("product")
      ? [
          { name: "Product strategy", category: "Product", rationale: "A common capability for product-focused roles; add it only if it reflects your experience." },
          { name: "Stakeholder communication", category: "Collaboration", rationale: "Useful for roles that coordinate decisions across teams; confirm it is accurate for you." },
          { name: "User research", category: "Product", rationale: "Consider this when your background includes learning from users or customers." },
          { name: "Roadmap planning", category: "Product", rationale: "Relevant when you have planned or prioritized product work." }
        ]
      : role.includes("data")
        ? [
            { name: "SQL", category: "Data", rationale: "Commonly requested in data-focused roles; add it only when you can support it." },
            { name: "Data analysis", category: "Data", rationale: "Consider this if your resume shows analysis or insight generation." },
            { name: "Data visualization", category: "Data", rationale: "Useful when you have communicated findings through charts or dashboards." },
            { name: "Python", category: "Programming", rationale: "A frequent data-role skill; confirm your working proficiency first." }
          ]
        : role.includes("engineer") || role.includes("developer") || role.includes("software")
          ? [
              { name: "API design", category: "Engineering", rationale: "Consider this if you have designed or maintained application interfaces." },
              { name: "Automated testing", category: "Engineering", rationale: "Useful when your work includes repeatable unit, integration, or end-to-end tests." },
              { name: "System design", category: "Engineering", rationale: "Add this only when your experience includes technical architecture decisions." },
              { name: "Technical documentation", category: "Communication", rationale: "Relevant when you document systems, decisions, or implementation guidance." }
            ]
          : [
              { name: "Communication", category: "Core strengths", rationale: "Consider this when your experience includes clear written or verbal coordination." },
              { name: "Problem solving", category: "Core strengths", rationale: "Add it when your resume can show how you worked through a difficult situation." },
              { name: "Project coordination", category: "Core strengths", rationale: "Useful when you have organized tasks, timelines, or contributors." },
              { name: "Documentation", category: "Core strengths", rationale: "Consider this if you have created accurate, useful records or guides." }
            ];

    return {
      suggestions,
      summary: input.targetRole
        ? `These are examples to consider for ${input.targetRole}; add only skills you can support with your experience.`
        : "These are general examples to consider; add only skills you can support with your experience."
    };
  }

  async generateBuilderSummarySuggestions(input: BuilderAssistanceInput) {
    const lines = input.resumeText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const headline = lines.find((line, index) => index > 0 && !line.includes("@") && !/^https?:\/\//i.test(line)) ?? input.targetRole ?? "Professional";
    const role = input.targetRole ?? headline;
    const evidence = lines.filter((line) => /^•\s*/.test(line)).map((line) => line.replace(/^•\s*/, "").replace(/[.!?]+$/, ""));
    const drafts = evidence.length
      ? evidence.slice(0, 3).map((item, index) => ({
          title: ["Evidence-led", "Achievement-focused", "Concise profile"][index] ?? "Professional profile",
          text: `${role} with experience in ${item}.`,
          rationale: "Uses a contribution already written in the resume; review the wording before using it."
        }))
      : [{
          title: "Documented profile",
          text: `${role} profile focused on the education, skills, and experience documented in this resume.`,
          rationale: "Keeps the draft grounded in the information already present in the resume."
        }];

    return {
      drafts
    };
  }

  async structureResumeImport(_input: ResumeImportInput): Promise<AiResumeImport> {
    // The fixture structures nothing, so every section falls back to dawn's rule-based reading.
    return aiResumeImportSchema.parse({});
  }

  async draftCoverLetter(_input: CoverLetterInput): Promise<AiCoverLetter> {
    // The fixture writes nothing, so dawn's template letter is used.
    return { paragraphs: [] };
  }

  async suggestKeywordBullets(_input: KeywordBulletsInput): Promise<AiKeywordBullets> {
    // The fixture never rewords bullets; the Skills option still works without AI.
    return { suggestions: [] };
  }

  async suggestBuilderExperience(input: BuilderExperienceAssistanceInput) {
    return {
      summary: "These are writing prompts, not claims about your work. Add only details you can verify.",
      suggestions: [
        { text: "Describe a specific responsibility handled in this role and the result it supported.", rationale: "Add the responsibility and outcome only when both reflect your work." },
        { text: "Explain a work product or process you managed and the outcome supported by your records.", rationale: "Use a concrete example that you can verify." },
        { text: "Summarize a change made in this role and include a result only when you can support it.", rationale: "Keep the action and result specific to your experience." }
      ]
    };
  }
}
