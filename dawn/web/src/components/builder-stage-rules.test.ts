import { describe, expect, it } from "vitest";
import {
  issueTargetId, stepIssues, bulletNeedsDetails, emailError, experienceSuggestionRequest, fixCount, moveItem, phoneError, stageHasContent, urlError, validStage, type StageKey
} from "@/components/builder-stage-rules";
import type { BuilderContent } from "@/lib/types";

const validateStage = (stage: StageKey, content: BuilderContent) => stepIssues(stage, content).map((issue) => issue.message);

const empty: BuilderContent = {
  contact: { name: "" },
  summary: "",
  education: [],
  experience: [],
  skills: [],
  projects: [],
  certifications: [],
  awards: [],
  languages: [],
  customSections: []
};

const complete: BuilderContent = {
  ...empty,
  contact: { name: "Mya Thandar", email: "mya@example.com", phone: "+95 9 123 456 789", headline: "Senior Accountant", country: "Myanmar" },
  summary: "Chartered accountant with seven years in month-end close.",
  education: [{ id: "edu-1", degree: "Bachelor of Commerce", institution: "Yangon University of Economics" }],
  experience: [{ id: "exp-1", title: "Senior Accountant", employer: "Golden Lotus" }],
  skills: [{ id: "skills-1", category: "Accounting", items: ["IFRS"] }]
};

describe("Builder field checks", () => {
  it("checks emails, phones, and links, and treats blank optional fields as fine", () => {
    expect(emailError("mya@example.com")).toBeUndefined();
    expect(emailError("mya@example")).toBe("Enter a valid email address.");
    expect(emailError("", true)).toBe("Email address is required.");
    expect(emailError("  ")).toBeUndefined();
    expect(phoneError("+95 9 123 456 789")).toBeUndefined();
    expect(phoneError("call me")).toBe("Enter a valid phone number.");
    expect(urlError("https://linkedin.com/in/mya")).toBeUndefined();
    expect(urlError("ftp://example.com")).toBe("Use an http:// or https:// URL.");
    expect(urlError("linkedin.com/in/mya")).toBe("Enter a valid URL, including https://.");
  });

  it("spots placeholder text left in a bullet", () => {
    expect(bulletNeedsDetails("Cut costs by XX%")).toBe(true);
    expect(bulletNeedsDetails("Led [team size] people")).toBe(true);
    expect(bulletNeedsDetails("Reconciled 40 bank accounts")).toBe(false);
  });

  it("falls back to the first stage for an unknown stage in the address", () => {
    expect(validStage("skills")).toBe("skills");
    expect(validStage("nonsense")).toBe("heading");
    expect(validStage(undefined)).toBe("heading");
  });
});

describe("Builder stage rules", () => {
  it("lists every missing heading field", () => {
    expect(validateStage("heading", empty)).toEqual([
      "Enter your full name.",
      "Email address is required.",
      "Phone number is required.",
      "Enter a professional headline.",
      "Enter your country or region."
    ]);
    expect(validateStage("heading", complete)).toEqual([]);
  });

  it("points each problem at its field", () => {
    const content = { ...complete, contact: { ...complete.contact, country: "" }, experience: [{ id: "exp-1", title: "Accountant" }] } as BuilderContent;

    expect(stepIssues("heading", content).map(issueTargetId)).toEqual(["builder-country"]);
    expect(stepIssues("experience", content).map(issueTargetId)).toEqual(["exp-1-employer"]);
  });

  it("asks to finish or remove half-filled links", () => {
    const content = { ...complete, contact: { ...complete.contact, links: [{ label: "LinkedIn", url: "" }, { label: "Site", url: "not a url" }] } };

    expect(validateStage("heading", content)).toEqual([
      "Complete link 1, or remove it.",
      "Enter a valid URL, including https://."
    ]);
  });

  it("only checks education and experience entries that have something in them", () => {
    const content = {
      ...empty,
      education: [{ id: "edu-1" }, { id: "edu-2", institution: "Yangon University" }],
      experience: [{ id: "exp-1", title: "Accountant" }]
    };

    expect(validateStage("education", content)).toEqual(["Add a degree or qualification."]);
    expect(validateStage("experience", content)).toEqual(["Add the employer."]);
  });

  it("needs a skill in every named skills group and a 20-character summary", () => {
    expect(validateStage("skills", { ...empty, skills: [{ id: "s", category: "Software", items: [" "] }] })).toEqual(["Add at least one skill to each named group."]);
    expect(validateStage("summary", { ...empty, summary: "Too short." })).toHaveLength(1);
  });

  it("waits for a first skill before counting empty named groups", () => {
    const named = { id: "a", category: "Accounting", items: [] };
    expect(fixCount("skills", { ...empty, skills: [named] })).toBe(0);
    expect(fixCount("skills", { ...empty, skills: [named, { id: "b", category: "Software", items: ["Excel"] }] })).toBe(1);
  });

  it("counts what to fix only on steps that were started", () => {
    const started = { ...empty, contact: { name: "Mya", headline: undefined } };

    expect(stageHasContent("heading", started)).toBe(true);
    expect(fixCount("heading", started)).toBe(4);
    expect(fixCount("heading", complete)).toBe(0);
    expect(stageHasContent("heading", empty)).toBe(false);
    expect(fixCount("heading", empty)).toBe(0);
    expect(fixCount("summary", empty)).toBe(0);
  });
});

describe("moving entries", () => {
  it("swaps neighbours and leaves the list alone at the edges", () => {
    expect(moveItem(["a", "b", "c"], 1, -1)).toEqual(["b", "a", "c"]);
    expect(moveItem(["a", "b", "c"], 1, 1)).toEqual(["a", "c", "b"]);
    expect(moveItem(["a", "b", "c"], 0, -1)).toEqual(["a", "b", "c"]);
    expect(moveItem(["a", "b", "c"], 2, 1)).toEqual(["a", "b", "c"]);
  });
});

describe("AI bullet request", () => {
  it("sends the role details and written bullets, leaving blanks out", () => {
    expect(experienceSuggestionRequest({ id: "e1", title: " Accountant ", employer: "abc", employmentType: "", current: true, bullets: ["Reconciled bank accounts", "  ", ""] }))
      .toEqual({ jobTitle: "Accountant", employer: "abc", employmentType: undefined, current: true, bullets: ["Reconciled bank accounts"] });
    expect(experienceSuggestionRequest({ id: "e2", bullets: [] }))
      .toEqual({ jobTitle: undefined, employer: undefined, employmentType: undefined, current: undefined, bullets: undefined });
  });
});
