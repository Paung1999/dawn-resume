import { describe, expect, it } from "vitest";
import { findResumes, type ResumeSort } from "@/lib/resume-list";
import type { ResumeSummary } from "@/lib/types";

const resume = (name: string, day: number, templateKey = "classic") => ({ id: name, name, templateKey, updatedAt: `2026-12-${String(day).padStart(2, "0")}T10:00:00Z` }) as ResumeSummary;
const resumes = [resume("Résumé 10", 5), resume("resume 2", 9, "timeline"), resume("Accountant, Golden Lotus", 1)];
const names = (search: string, sort: ResumeSort = "newest") => findResumes(resumes, search, sort).map(({ name }) => name);

describe("Finding a resume", () => {
  it("looks for every word in the name or template, whatever the capitals and accents", () => {
    expect(names("RESUME")).toEqual(["resume 2", "Résumé 10"]);
    expect(names(" lotus account ")).toEqual(["Accountant, Golden Lotus"]);
    expect(names("resume timeline")).toEqual(["resume 2"]);
    expect(names("nurse")).toEqual([]);
    expect(names("  ")).toHaveLength(3);
  });

  it("sorts by date and by name, counting numbers as numbers", () => {
    expect(names("", "newest")).toEqual(["resume 2", "Résumé 10", "Accountant, Golden Lotus"]);
    expect(names("", "oldest")).toEqual(["Accountant, Golden Lotus", "Résumé 10", "resume 2"]);
    expect(names("", "name")).toEqual(["Accountant, Golden Lotus", "resume 2", "Résumé 10"]);
    expect(resumes[0].name).toBe("Résumé 10");
  });
});
