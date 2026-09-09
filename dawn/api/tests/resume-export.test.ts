import { describe, expect, it } from "vitest";
import { renderDocx, renderPdf } from "../src/services/resumeExport/render";

const input = {
  name: "Senior Product Engineer",
  templateKey: "modern",
  contentJson: {
    contact: {
      name: "Dawn Demo",
      headline: "Product-minded full-stack engineer",
      email: "demo@example.com",
      location: "Yangon, Myanmar"
    },
    summary: "Engineer who turns complex product problems into clear, measurable outcomes.",
    experience: [{
      title: "Senior Engineer",
      company: "Bright Pixel",
      startDate: "2022",
      current: true,
      bullets: ["Improved checkout conversion by 18%."]
    }],
    education: [{ degree: "BSc Computer Science", school: "Dawn University" }],
    skills: ["React", "TypeScript", "PostgreSQL"],
    projects: [{ name: "Dawn", description: "Resume intelligence for the next chapter.", bullets: ["Built a structured editor."] }],
    certifications: ["AWS Certified Developer"],
    awards: [],
    languages: ["English"]
  }
};

describe("resume exports", () => {
  it("renders a valid PDF document", async () => {
    const buffer = await renderPdf(input);
    expect(buffer.subarray(0, 8).toString("ascii")).toBe("%PDF-1.3");
    expect(buffer.length).toBeGreaterThan(500);
  });

  it("renders a valid DOCX zip package", async () => {
    const buffer = await renderDocx(input);
    expect(buffer.subarray(0, 4).toString("hex")).toBe("504b0304");
    expect(buffer.length).toBeGreaterThan(1000);
  });
});
