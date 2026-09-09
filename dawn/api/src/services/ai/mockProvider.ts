import {
  aiAnalysisResultSchema,
  aiResumeHealthResultSchema,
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
    const checks = Object.values(signals.sectionChecks);
    const sectionScore = Math.round(
      checks.filter(Boolean).length / Math.max(checks.length, 1) * 100
    );
    const keywordScore = Math.round(
      signals.matchedKeywords.length /
      Math.max(signals.matchedKeywords.length + signals.missingKeywords.length, 1) * 100
    );
    const score = Math.round(keywordScore * 0.45 + sectionScore * 0.25 + 60 * 0.3);

    return aiAnalysisResultSchema.parse({
      score,
      summary: "This local AI fixture analyzed the resume against the supplied job description using the same structured contract as a real provider.",
      matchedKeywords: signals.matchedKeywords.slice(0, 40),
      missingKeywords: signals.missingKeywords.slice(0, 40),
      breakdown: {
        keywordAlignment: keywordScore,
        skillsEvidence: keywordScore,
        achievementsClarity: 60,
        structureReadability: sectionScore,
        jobCoverage: keywordScore
      },
      recommendations: [
        ...(signals.missingKeywords.length > 0 ? [{
          id: "missing-keywords",
          severity: "high",
          section: "Skills and experience",
          title: "Add evidence for missing job keywords",
          explanation: "The job description includes " + signals.missingKeywords.slice(0, 5).join(", ") + ", but the resume does not clearly mention them.",
          suggestedAction: "Only add these terms when they are truthful and supported by your experience."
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
}
