import {
  aiAnalysisResultSchema,
  aiResumeHealthResultSchema,
  type AnalysisInput,
  type JobExtraction,
  type ResumeAiProvider,
  type ResumeHealthInput,
  structuredResumeSchema
} from "./types";

function sectionText(input: string, title: string) {
  const match = input.match(new RegExp(`(?:^|\\n)\\s*${title}\\s*:?\\s*\\n([\\s\\S]*?)(?=\\n\\s*(?:SUMMARY|PROFILE|EXPERIENCE|EMPLOYMENT|WORK HISTORY|EDUCATION|SKILLS|PROJECTS|CERTIFICATIONS|AWARDS|LANGUAGES)\\s*:?(?:\\n|$)|$)`, "i"));
  return match?.[1]?.trim() || "";
}

function nonEmptyLines(input: string) {
  return input.split(/\r?\n/).map((line) => line.replace(/^[-•*]\s*/, "").trim()).filter(Boolean);
}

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

  async extractResume(input: string) {
    const lines = nonEmptyLines(input);
    const email = input.match(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/)?.[0] || "";
    const phone = input.match(/(?:\+?\d[\d ()-]{7,}\d)/)?.[0]?.trim() || "";
    const name = lines.find((line) => !line.includes("@") && !/^https?:\/\//i.test(line) && line.length <= 80) || "";
    const summary = sectionText(input, "(?:SUMMARY|PROFILE)");
    const experienceText = sectionText(input, "(?:EXPERIENCE|EMPLOYMENT|WORK HISTORY)");
    const educationText = sectionText(input, "EDUCATION");
    const skillsText = sectionText(input, "SKILLS");
    const experienceLines = nonEmptyLines(experienceText);
    const educationLines = nonEmptyLines(educationText);
    const skills = nonEmptyLines(skillsText).flatMap((line) => {
      const [category, values] = line.split(/:\s*/, 2);
      return values ? [{ category: category.trim(), items: values.split(/[,|·]/).map((item) => item.trim()).filter(Boolean) }] : [{ category: "", items: line.split(/[,|·]/).map((item) => item.trim()).filter(Boolean) }];
    });

    return structuredResumeSchema.parse({
      contact: { name, email, phone },
      summary,
      experience: experienceText ? [{ title: experienceLines[0] || "", company: experienceLines[1] || "", bullets: experienceLines.slice(2) }] : [],
      education: educationText ? [{ degree: educationLines[0] || "", school: educationLines[1] || "", details: educationLines.slice(2).join(" ") }] : [],
      skills,
      projects: [],
      certifications: [],
      awards: [],
      languages: [],
      customSections: []
    });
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
