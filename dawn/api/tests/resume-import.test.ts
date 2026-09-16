import { describe, expect, it } from "vitest";
import { MockResumeAiProvider } from "../src/services/ai/mockProvider";

describe("resume import extraction", () => {
  it("maps common resume sections into builder content without inventing facts", async () => {
    const provider = new MockResumeAiProvider();
    const result = await provider.extractResume([
      "Ada Lovelace",
      "ada@example.com",
      "SUMMARY",
      "Mathematician building analytical systems.",
      "EXPERIENCE",
      "Analyst",
      "Analytical Engines",
      "Improved reporting accuracy by 20%.",
      "EDUCATION",
      "BSc Mathematics",
      "University of London",
      "SKILLS",
      "Languages: Python, SQL"
    ].join("\n"));

    expect(result.contact.name).toBe("Ada Lovelace");
    expect(result.contact.email).toBe("ada@example.com");
    expect(result.summary).toContain("analytical systems");
    expect(result.experience[0]?.title).toBe("Analyst");
    expect(result.education[0]?.school).toBe("University of London");
    expect(result.skills).toEqual([{ category: "Languages", items: ["Python", "SQL"] }]);
  });
});
