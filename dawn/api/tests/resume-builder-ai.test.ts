import { describe, expect, it } from "vitest";
import { normalizeBuilderSkillSuggestions, normalizeBuilderSummarySuggestions, normalizeBuilderExperienceSuggestions } from "../src/modules/resumeBuilder/assistance";
import { MockResumeAiProvider } from "../src/services/ai/mockProvider";

const input = {
  resumeText: [
    "Ada Lovelace",
    "Software engineer",
    "Experience",
    "Built a TypeScript platform that reduced release time by 30%.",
    "Skills",
    "TypeScript, React"
  ].join("\n"),
  targetRole: "Frontend engineer",
  industry: "Technology"
};

describe("resume builder AI assistance", () => {
  it("returns transient, review-required mock suggestions without saving them", async () => {
    const provider = new MockResumeAiProvider();
    const rawSkills = await provider.suggestBuilderSkills(input);
    const skills = normalizeBuilderSkillSuggestions(rawSkills, input);
    const rawSummaries = await provider.generateBuilderSummarySuggestions(input);
    const summaries = normalizeBuilderSummarySuggestions(rawSummaries, input);

    expect(skills.reviewRequired).toBe(true);
    expect(skills.suggestions.length).toBeGreaterThan(0);
    expect(skills.suggestions[0]?.id).toBe("skill-suggestion-1");
    expect(summaries.reviewRequired).toBe(true);
    expect(summaries.drafts).toHaveLength(1);
    expect(summaries.drafts[0]?.id).toBe("summary-draft-1");
  });

  it("deduplicates suggestions and excludes skills already present in the resume", () => {
    const result = normalizeBuilderSkillSuggestions({
      suggestions: [
        { name: "React", category: "Frontend", rationale: "Already present and should not be suggested again." },
        { name: "TypeScript", category: "Languages", rationale: "Already present and should not be suggested again." },
        { name: "Accessibility", category: "Frontend", rationale: "Consider this when you can support it with your work." },
        { name: "accessibility", category: "Frontend", rationale: "Duplicate suggestions should be collapsed." }
      ],
      summary: "Review each suggestion before adding it."
    }, input);

    expect(result.suggestions).toEqual([{
      id: "skill-suggestion-1",
      name: "Accessibility",
      category: "Frontend",
      rationale: "Consider this when you can support it with your work."
    }]);
  });

  it("drops a summary draft containing an unsupported measurable claim", () => {
    const result = normalizeBuilderSummarySuggestions({
      drafts: [{
        title: "Unsupported metric",
        text: "Software engineer who improved platform delivery by 99% through thoughtful collaboration.",
        rationale: "This should be rejected because the metric is not in the resume."
      }]
    }, input);

    expect(result.drafts).toEqual([]);
  });

  it("drops summary drafts that use a name, pronouns, filler, or more than three sentences", () => {
    const result = normalizeBuilderSummarySuggestions({
      drafts: [
        { title: "Name-led", text: "Ada Lovelace is a software engineer focused on product quality.", rationale: "Name should be omitted." },
        { title: "Pronouns", text: "Software engineer with documented experience. She supports product quality.", rationale: "Third person should be omitted." },
        { title: "Filler", text: "Seasoned software engineer with documented experience.", rationale: "Filler should be omitted." },
        { title: "First person", text: "I build software with a focus on product quality.", rationale: "Pronouns should be omitted." },
        { title: "Too long", text: "Software engineer with product experience. Focused on quality. Prepared for delivery. Adds a fourth sentence.", rationale: "Long drafts should be omitted." },
        { title: "Valid", text: "Software engineer with experience building a TypeScript platform.", rationale: "This stays focused on the resume evidence." }
      ]
    }, input);

    expect(result.drafts.map((draft) => draft.title)).toEqual(["Valid"]);
  });

  it("drops experience suggestions with real placeholders, title restatements, and near-duplicates", () => {
    const result = normalizeBuilderExperienceSuggestions({
      summary: "Review each suggestion.",
      suggestions: [
        { text: "Prepared quarterly portfolio analysis for senior lending teams.", rationale: "Supported by an example." },
        { text: "Reviewed [specify compliance measures] before each transaction.", rationale: "Contains the bad source placeholder." },
        { text: "Leveraged Finance Manager experience.", rationale: "Only repeats the title." },
        { text: "Prepared quarterly portfolio analysis for senior lending team.", rationale: "Near duplicate." },
        { text: "Organized deal workflow with [provide details] before approval.", rationale: "Contains the other real bad placeholder." }
      ]
    }, { jobTitle: "Leveraged Finance Manager", employer: "Example Bank" });

    expect(result.suggestions.map((suggestion) => suggestion.text)).toEqual([
      "Prepared quarterly portfolio analysis for senior lending teams."
    ]);
  });

  it("keeps role-typical experience suggestions but drops repeats of existing bullets and unsupported numbers", () => {
    const result = normalizeBuilderExperienceSuggestions({
      summary: "Keep only bullets that describe your own work.",
      suggestions: [
        { text: "Prepared monthly financial statements and supporting schedules.", rationale: "Confirm you prepared these." },
        { text: "Reconciled bank and ledger accounts each month.", rationale: "Repeats an existing bullet." },
        { text: "Cut month-end close time by 30% through new checklists.", rationale: "Invented metric." },
        { text: "Recorded invoices for 12 entities in Xero.", rationale: "Supported by the resume." }
      ]
    }, {
      jobTitle: "Accountant",
      employer: "abc",
      existingBullets: ["Reconciled bank and ledger accounts every month."],
      resumeText: "Skills: Xero, IFRS. Managed books for 12 entities."
    });

    expect(result.suggestions.map((suggestion) => suggestion.text)).toEqual([
      "Prepared monthly financial statements and supporting schedules.",
      "Recorded invoices for 12 entities in Xero."
    ]);
  });

  it("maps malformed provider output to a safe AI error", () => {
    expect(() => normalizeBuilderSummarySuggestions({ drafts: [{ text: "too short" }] }, input))
      .toThrow("invalid summary suggestions");
    expect(() => normalizeBuilderSkillSuggestions({ suggestions: [{ name: "React" }] }, input))
      .toThrow("invalid skill suggestions");
  });
});
