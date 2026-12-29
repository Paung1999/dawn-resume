import { useState } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HeadingStage } from "@/components/builder-heading-stage";
import type { BuilderContent } from "@/lib/types";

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

/** Holds the content in state, the way the Builder page does. */
function Stage({ initial = empty }: { initial?: BuilderContent }) {
  const [content, setContent] = useState(initial);
  return <HeadingStage content={content} updateContent={(updater) => setContent(updater)} language="en-US" />;
}

/** A text field by its accessible name, which leaves out the hidden "*" on required labels. */
const input = (name: string) => screen.getByRole("textbox", { name });

/** The error shown inside the same field as the input with this label, if any. */
function fieldError(label: string) {
  const field = input(label).closest(".space-y-2");
  return field?.querySelector('[role="alert"]')?.textContent ?? null;
}

describe("Builder heading stage", () => {
  it("shows each required-field error next to its own field", () => {
    render(<Stage />);

    expect(fieldError("Full name")).toBe("Full name is required.");
    expect(fieldError("Professional headline")).toBe("Professional headline is required.");
    expect(fieldError("Country or region")).toBe("Country or region is required.");
    expect(fieldError("Phone")).toBe("Phone number is required.");
    expect(fieldError("Email address")).toBe("Email address is required.");
    expect(fieldError("City")).toBeNull();
  });

  it("replaces the error as the user types, and clears it once the value is valid", async () => {
    const user = userEvent.setup();
    render(<Stage />);

    await user.type(input("Email address"), "mya@example");
    expect(fieldError("Email address")).toBe("Enter a valid email address.");
    expect(input("Email address")).toBeInvalid();
    expect(input("Email address")).toHaveAccessibleDescription("Enter a valid email address.");

    await user.type(input("Email address"), ".com");
    expect(fieldError("Email address")).toBeNull();
    expect(input("Email address")).toBeValid();
    expect(fieldError("Full name")).toBe("Full name is required.");
  });

  it("only adds a link that has a label and a web address", async () => {
    const user = userEvent.setup();
    render(<Stage />);

    await user.click(screen.getByRole("button", { name: "Add link" }));
    expect(fieldError("Label")).toBe("Add a label for the link.");
    expect(input("Label")).toHaveFocus();

    await user.type(input("Label"), "Portfolio");
    await user.type(input("URL"), "ftp://example.com");
    await user.click(screen.getByRole("button", { name: "Add link" }));
    expect(fieldError("URL")).toBe("Use an http:// or https:// URL.");
    expect(input("URL")).toHaveFocus();
    expect(input("URL")).toHaveAccessibleDescription("Use an http:// or https:// URL.");

    await user.clear(input("URL"));
    await user.type(input("URL"), "https://mya.example.com");
    await user.click(screen.getByRole("button", { name: "Add link" }));
    expect(screen.getByRole("button", { name: "Remove Portfolio" })).toBeInTheDocument();
    expect(screen.getByDisplayValue("https://mya.example.com")).toBeInTheDocument();
  });
});
