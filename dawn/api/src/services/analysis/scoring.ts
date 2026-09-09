const stopWords = new Set([
  "about", "after", "also", "and", "are", "been", "from", "have", "into", "that",
  "their", "this", "with", "your", "will", "you", "the", "for", "our", "who",
  "job", "role", "work", "years", "year", "team", "ability", "including"
]);

export function tokenize(text: string) {
  return [...new Set(
    text
      .toLowerCase()
      .match(/[a-z][a-z0-9+#.-]{2,}/g)
      ?.filter((term) => !stopWords.has(term)) ?? []
  )];
}

export function plainTextFromContent(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(plainTextFromContent).filter(Boolean).join(" ");
  if (value && typeof value === "object") {
    return Object.entries(value)
      .map(([key, child]) => key + " " + plainTextFromContent(child))
      .join(" ");
  }
  return "";
}

export function runDeterministicScoring(resumeText: string, jobDescriptionText: string) {
  const resumeTerms = new Set(tokenize(resumeText));
  const jobTerms = tokenize(jobDescriptionText);
  const uniqueJobTerms = [...new Set(jobTerms)];
  const matchedKeywords = uniqueJobTerms.filter((term) => resumeTerms.has(term));
  const missingKeywords = uniqueJobTerms.filter((term) => !resumeTerms.has(term)).slice(0, 100);
  const keywordScore = Math.round(
    matchedKeywords.length / Math.max(uniqueJobTerms.length, 1) * 100
  );

  const sectionChecks = {
    contact: /(?:email|phone|linkedin|github)/i.test(resumeText),
    summary: /(?:summary|profile|objective)/i.test(resumeText),
    experience: /(?:experience|employment|work history)/i.test(resumeText),
    education: /education/i.test(resumeText),
    skills: /skills|technologies|tools/i.test(resumeText)
  };
  const sectionScore = Math.round(
    Object.values(sectionChecks).filter(Boolean).length /
    Object.keys(sectionChecks).length * 100
  );
  const overallScore = Math.round(keywordScore * 0.5 + sectionScore * 0.3 + 60 * 0.2);

  return {
    overallScore,
    matchedKeywords,
    missingKeywords,
    sectionChecks,
    breakdown: {
      keywordAlignment: keywordScore,
      skillsEvidence: keywordScore,
      achievementsClarity: 60,
      structureReadability: sectionScore,
      jobCoverage: keywordScore
    }
  };
}

