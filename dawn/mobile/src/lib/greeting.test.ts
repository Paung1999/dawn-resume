import { firstName, greetingFor } from "./greeting";

describe("greetingFor", () => {
  it("greets by time of day, like the web dashboard", () => {
    expect(greetingFor(new Date(2026, 0, 1, 4, 59))).toBe("Good evening");
    expect(greetingFor(new Date(2026, 0, 1, 5, 0))).toBe("Good morning");
    expect(greetingFor(new Date(2026, 0, 1, 12, 0))).toBe("Good afternoon");
    expect(greetingFor(new Date(2026, 0, 1, 18, 0))).toBe("Good evening");
  });
});

describe("firstName", () => {
  it("uses the first word of the name", () => {
    expect(firstName("  Mya Su Khaing ")).toBe("Mya");
  });
});
