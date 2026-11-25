import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ findUnique: vi.fn() }));
vi.mock("../src/db", () => ({ prisma: { userPreference: { findUnique: mocks.findUnique } } }));

import { assistanceInputFor } from "../src/modules/resumeBuilder/routes";
import { blankResumeContent, normalizeResumeContent } from "../src/modules/resumeBuilder/schema";

const contentWith = (headline?: string) => normalizeResumeContent({ ...blankResumeContent, contact: { name: "Mya", ...(headline !== undefined ? { headline } : {}) } });

afterEach(() => {
  vi.resetAllMocks();
});

describe("AI suggestion context from career preferences", () => {
  it("uses preferences when neither the request nor the headline gives a role", async () => {
    mocks.findUnique.mockResolvedValue({ targetRole: "Senior Accountant", experienceLevel: "Senior", industry: "Banking" });

    const input = await assistanceInputFor("user-1", contentWith(""), {});

    expect(mocks.findUnique).toHaveBeenCalledWith({ where: { userId: "user-1" } });
    expect(input).toMatchObject({ personName: "Mya", targetRole: "Senior Accountant", industry: "Banking", experienceLevel: "Senior" });
  });

  it("prefers the request, then the resume headline, over preferences", async () => {
    mocks.findUnique.mockResolvedValue({ targetRole: "Senior Accountant", experienceLevel: null, industry: "Banking" });

    expect(await assistanceInputFor("user-1", contentWith("Financial Analyst"), {})).toMatchObject({ targetRole: "Financial Analyst", industry: "Banking" });
    expect(await assistanceInputFor("user-1", contentWith("Financial Analyst"), { targetRole: "Auditor", industry: "Retail" }))
      .toMatchObject({ targetRole: "Auditor", industry: "Retail" });
  });

  it("works when the user has no saved preferences", async () => {
    mocks.findUnique.mockResolvedValue(null);

    const input = await assistanceInputFor("user-1", contentWith(), {});

    expect(input.targetRole).toBeUndefined();
    expect(input.industry).toBeUndefined();
    expect(input.experienceLevel).toBeUndefined();
  });
});
