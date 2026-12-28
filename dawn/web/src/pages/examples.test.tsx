import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { ExamplePaper, findPhrases } from "@/components/example-paper";
import { exampleLayout, exampleResumes, startingPageContent } from "@/lib/example-resumes";
import { ExampleDetailPage, ExamplesPage } from "@/pages/examples";
import { renderWithProviders } from "@/test/render";

vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });

const app = (
  <Routes>
    <Route path="/app/examples" element={<ExamplesPage />} />
    <Route path="/app/examples/:key" element={<ExampleDetailPage />} />
  </Routes>
);
const roles = () => screen.queryAllByRole("listitem").map((item) => within(item).getByRole("link").getAttribute("href")!.split("/").at(-1));

/** Every piece of text in a resume, apart from ids. */
function texts(value: unknown, key = ""): string[] {
  if (typeof value === "string") return key === "id" ? [] : [value];
  if (Array.isArray(value)) return value.flatMap((item) => texts(item, key));
  return value && typeof value === "object" ? Object.entries(value).flatMap(([name, item]) => texts(item, name)) : [];
}

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  Element.prototype.scrollIntoView = vi.fn();
});

describe("Examples page", () => {
  it("filters by field and job, and offers a way back when nothing fits", async () => {
    const { user } = renderWithProviders(app, { route: "/app/examples" });
    expect(roles()).toHaveLength(8);
    expect(screen.getByText(/people and companies are invented/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Health and education" }));
    expect(roles()).toEqual(["teacher", "nurse"]);
    await user.type(screen.getByLabelText("Search by job"), "NURS");
    expect(roles()).toEqual(["nurse"]);
    await user.type(screen.getByLabelText("Search by job"), "x");
    expect(screen.getByText("No example for that job yet")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Show all examples" }));
    expect(roles()).toHaveLength(8);
    expect(screen.getByLabelText("Search by job")).toHaveFocus();
  });
});

describe("Example page", () => {
  it("switches between the finished example and the starting page", async () => {
    const { user } = renderWithProviders(app, { route: "/app/examples/accountant" });
    const reason = screen.getByRole("button", { name: /Lines end in a result/ });
    expect(reason).toHaveAttribute("aria-pressed", "true");
    expect(within(screen.getByRole("region", { name: "Example resume" })).getByText("Elena Petrov")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "See your starting page" }));
    const starting = screen.getByRole("region", { name: "Your starting page" });
    expect(starting).toHaveTextContent("How many accounts you reconcile, and their size.");
    expect(starting).not.toHaveTextContent("Elena");
    expect(reason).toHaveAttribute("aria-pressed", "false");

    await user.click(screen.getByRole("button", { name: /You can see the size/ }));
    expect(screen.getByRole("region", { name: "Example resume" })).toBeInTheDocument();
  });

  it("explains an address with no example", () => {
    renderWithProviders(app, { route: "/app/examples/astronaut" });
    expect(screen.getByRole("heading", { name: "There is no example here" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All examples" })).toBeInTheDocument();
  });
});

describe.each(exampleResumes)("$key example", (example) => {
  const { content, notes = [] } = example;

  it("draws without links, and with every highlighted phrase on the page", () => {
    const { container } = render(<ExamplePaper content={content} layout={exampleLayout(example)} />);
    expect(container.querySelector("a")).toBeNull();
    for (const { phrases } of notes) expect(findPhrases(container, phrases).map(String)).toEqual(phrases);
  });

  it("keeps its own story out of the starting page", () => {
    const starting = startingPageContent(example);
    if (!starting) return;
    expect(starting.experience).toHaveLength(content.experience.length);
    expect(starting.skills.map((group) => group.category)).toEqual(content.skills.map((group) => group.category));
    const headings = content.skills.map((group) => group.category);
    const own = texts(content).filter((text) => text && !headings.includes(text));
    expect(texts(starting).filter((text) => own.includes(text))).toEqual([]);
  });
});
