import { describe, expect, it } from "vitest";
import { uploadedFileName } from "../src/services/resumeFile/uploadName";

describe("uploadedFileName", () => {
  it("decodes names from the mobile app, including non-English ones", () => {
    expect(uploadedFileName("My%20Resume%20(final).pdf", true)).toBe("My Resume (final).pdf");
    expect(uploadedFileName(`${encodeURIComponent("ကိုယ်ရေးရာဇဝင်")}.pdf`, true)).toBe("ကိုယ်ရေးရာဇဝင်.pdf");
  });

  it("leaves browser names alone", () => {
    expect(uploadedFileName("100%25 done.pdf", false)).toBe("100%25 done.pdf");
  });

  it("keeps a name that isn't valid percent-encoding", () => {
    expect(uploadedFileName("50% off.pdf", true)).toBe("50% off.pdf");
  });
});
