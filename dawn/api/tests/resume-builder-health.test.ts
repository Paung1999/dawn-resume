import { describe, expect, it, vi } from "vitest";
import { getBuilderResumeHealthSnapshot, mapBuilderContentToCheckerInput, prepareBuilderResumeHealthCache, reviewBuilderResumeHealth } from "../src/modules/resumeBuilder/health";
import { blankResumeContent, normalizeResumeContent } from "../src/modules/resumeBuilder/schema";
import { MockResumeAiProvider } from "../src/services/ai/mockProvider";

const content = normalizeResumeContent({
  ...blankResumeContent,
  contact: { name: "Jordan Lee", headline: "Product Operations Manager", email: "jordan@example.test", phone: "+1 555 010 2020" },
  summary: "Product operations leader who improves delivery through clear coordination.",
  experience: [{
    id: "role-1",
    title: "Product Operations Manager",
    employer: "Example Organization",
    startDate: "2020",
    endDate: "2024",
    bullets: ["Improved release workflows by 25% through documentation and coordination."]
  }],
  education: [{ id: "education-1", degree: "B.A. Communications", institution: "Central College", endDate: "2018" }],
  skills: [{ id: "skills-1", category: "Tools", items: ["Jira", "Excel"] }]
});

describe("builder resume health mapping and cache", () => {
  it("maps structured builder content to the same checker text input shape", () => {
    const mapped = mapBuilderContentToCheckerInput(content);

    expect(mapped.source).toEqual({ sourceType: "BUILDER", pageCount: null });
    expect(mapped.text).toContain("Jordan Lee");
    expect(mapped.text).toContain("Product Operations Manager");
    expect(mapped.text).toContain("Example Organization");
    expect(mapped.text).toContain("Improved release workflows by 25%");
    expect(mapped.text).toContain("Central College");
    expect(mapped.text).toContain("Jira, Excel");
  });

  it("includes Languages and custom section entries in checker text mapping", () => {
    const withOptionalSections = normalizeResumeContent({
      ...content,
      languages: [{ id: "lang-1", language: "English", proficiency: "native" }],
      customSections: [{ id: "custom-talks", title: "Talks", entries: [{ id: "talk-1", title: "Delivery Systems", subtitle: "Tech Forum", startDate: undefined, endDate: undefined, bullets: ["Presented findings to 100 attendees"] }] }]
    });
    const mapped = mapBuilderContentToCheckerInput(withOptionalSections);
    expect(mapped.text).toContain("English (Native)");
    expect(mapped.text).toContain("Talks");
    expect(mapped.text).toContain("Delivery Systems");
    expect(mapped.text).toContain("Presented findings to 100 attendees");
  });

  it("returns a hash-matched AI result from cache without calling the model, and marks changed content stale", async () => {
    const provider = new MockResumeAiProvider();
    const analyze = vi.fn((input) => provider.analyzeResumeHealth(input));
    const deterministicCache = prepareBuilderResumeHealthCache(content);
    const firstReview = await reviewBuilderResumeHealth(content, deterministicCache, "mock", analyze, "2026-11-06T00:00:00.000Z");
    expect(firstReview.snapshot.reviewState).toBe("current");
    expect(firstReview.snapshot.aiReviewUnavailable).toBe(false);
    expect(analyze).toHaveBeenCalledTimes(1);

    const cacheHit = await reviewBuilderResumeHealth(content, firstReview.cache, "mock", analyze, "2026-11-06T00:01:00.000Z");
    expect(cacheHit.snapshot.cached).toBe(true);
    expect(cacheHit.snapshot.checkedAt).toBe("2026-11-06T00:00:00.000Z");
    expect(analyze).toHaveBeenCalledTimes(1);

    const changedContent = normalizeResumeContent({ ...content, summary: "Product operations leader focused on delivery quality and change management." });
    const stale = getBuilderResumeHealthSnapshot(changedContent, cacheHit.cache);
    expect(stale.reviewState).toBe("stale");
    expect(stale.contentHash).not.toBe(cacheHit.cache.contentHash);

    const refreshed = await reviewBuilderResumeHealth(changedContent, cacheHit.cache, "mock", analyze, "2026-11-06T00:02:00.000Z");
    expect(refreshed.snapshot.reviewState).toBe("current");
    expect(refreshed.cache.fullReview?.contentHash).toBe(refreshed.cache.contentHash);
    expect(analyze).toHaveBeenCalledTimes(2);
  });
});
