import { describe, expect, it, vi } from "vitest";
import { forgetAllDrafts, forgetSavedDraft, keepDraft, readDraft, readDrafts } from "@/lib/drafts";

describe("Kept drafts", () => {
  it("keeps each kind and id apart", () => {
    keepDraft("application", "job-1", { notes: "One" });
    keepDraft("application", "job-2", { notes: "Two" });
    keepDraft("cover-letter", "job-1", { body: "Dear team" });

    expect(readDrafts("application")).toEqual({ "job-1": { notes: "One" }, "job-2": { notes: "Two" } });
    expect(readDraft("cover-letter", "job-1")).toEqual({ body: "Dear team" });

    keepDraft("application", "job-1", undefined);
    expect(readDraft("application", "job-1")).toBeUndefined();
  });

  it("forgets a saved draft, but not one edited while it was saving", () => {
    keepDraft("application", "job-1", { notes: "Newer" });
    forgetSavedDraft("application", "job-1", { notes: "Older" });
    expect(readDraft("application", "job-1")).toEqual({ notes: "Newer" });
    forgetSavedDraft("application", "job-1", { notes: "Newer" });
    expect(readDraft("application", "job-1")).toBeUndefined();
  });

  it("removes all writing for a deleted account, and leaves other settings", () => {
    keepDraft("cover-letter", "job-1", { body: "Dear team" });
    localStorage.setItem("dawn:resume-builder:resume-1", "{}");
    localStorage.setItem("other", "dark");
    forgetAllDrafts();
    expect(localStorage.length).toBe(1);
    expect(localStorage.getItem("other")).toBe("dark");
  });

  it("ignores a damaged draft and storage that refuses to work", () => {
    localStorage.setItem("dawn:draft:cover-letter:job-1", "{not json");
    expect(readDraft("cover-letter", "job-1")).toBeUndefined();

    vi.spyOn(localStorage, "setItem").mockImplementation(() => { throw new Error("full"); });
    expect(() => keepDraft("cover-letter", "job-1", { body: "Dear team" })).not.toThrow();
  });
});
