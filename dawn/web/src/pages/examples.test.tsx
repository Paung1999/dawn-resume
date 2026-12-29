import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { ExamplePaper, findPhrases } from "@/components/example-paper";
import { api, ApiError } from "@/lib/api";
import { builderHints, exampleLayout, exampleResumes, resumeFromExample, startingPageContent } from "@/lib/example-resumes";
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
    expect(roles()).toHaveLength(18);
    expect(screen.getByText(/people and companies are invented/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Health and education" }));
    expect(roles()).toEqual(["teacher", "nurse"]);
    await user.type(screen.getByLabelText("Search by job"), "NURS");
    expect(roles()).toEqual(["nurse"]);
    await user.type(screen.getByLabelText("Search by job"), "x");
    expect(screen.getByText("No example for that job yet")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Show all examples" }));
    expect(roles()).toHaveLength(18);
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

  it("starts a resume with the example's structure", async () => {
    const create = vi.spyOn(api, "createBuilderResume").mockRejectedValueOnce(new ApiError(503, "BUSY", "The server is busy.")).mockResolvedValueOnce({ id: "new-1" } as never);
    const { user } = renderWithProviders(<Routes><Route path="/app/examples/:key" element={<ExampleDetailPage />} /><Route path="/app/resumes/new-1/build/heading" element={<p>Builder</p>} /></Routes>, { route: "/app/examples/accountant" });

    await user.click(screen.getByRole("button", { name: "Use this structure" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The server is busy.");
    await user.click(screen.getByRole("button", { name: "Use this structure" }));
    expect(await screen.findByText("Builder")).toBeInTheDocument();
    expect(create).toHaveBeenLastCalledWith(expect.objectContaining({ name: "Accountant resume", layout: expect.objectContaining({ exampleKey: "accountant" }) }));
    create.mockRestore();
  });

  it("explains an address with no example", () => {
    renderWithProviders(app, { route: "/app/examples/astronaut" });
    expect(screen.getByRole("heading", { name: "There is no example here" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All examples" })).toBeInTheDocument();
  });
});

describe.each(exampleResumes)("$key example", (example) => {
  const { content, notes, hints } = example;

  it("draws without links, and with every highlighted phrase on the page", () => {
    const { container } = render(<ExamplePaper content={content} layout={exampleLayout(example)} />);
    expect(container.querySelector("a")).toBeNull();
    for (const { phrases } of notes) expect(findPhrases(container, phrases).map(String)).toEqual(phrases);
  });

  it("starts a resume with nothing but its structure", () => {
    const created = resumeFromExample(example);
    const headings = [...content.skills.map((group) => group.category), ...content.customSections.map((section) => section.title)];
    // Whatever is written in the new resume is a skill heading, a section title or a language level. No example text, and no hints.
    expect(texts(created.content).filter(Boolean).filter((text) => !headings.includes(text) && text !== "basic")).toEqual([]);
    expect(created.content.experience).toHaveLength(content.experience.length);
    expect([...created.content.skills!.map((group) => group.category), ...created.content.customSections!.map((section) => section.title)]).toEqual(headings);
    expect(created.layout.sectionOrder!.filter((key) => key.startsWith("custom:"))).toEqual(created.content.customSections!.map(({ id }) => `custom:${id}`));
    expect(created.layout).toMatchObject({ templateKey: example.template, exampleKey: example.key, sectionOrder: exampleLayout(example).sectionOrder });

    const shown = builderHints(example.key)!;
    expect(created.content.experience!.map((job) => shown.jobs[job.id]!.length)).toEqual(created.content.experience!.map((job) => job.bullets!.length));
    expect(created.content.skills!.every((group) => shown.skills[group.id])).toBe(true);
  });

  it("has a reason or a hint for every part, and marks each reason", () => {
    expect(notes).toHaveLength(4);
    expect(notes.every(({ phrases }) => phrases.length > 0)).toBe(true);
    expect(hints.jobs).toHaveLength(content.experience.length);
    expect(hints.skills).toHaveLength(content.skills.length);
  });

  it("keeps its own story out of the starting page", () => {
    const starting = startingPageContent(example);
    expect(starting.experience).toHaveLength(content.experience.length);
    expect(starting.skills.map((group) => group.category)).toEqual(content.skills.map((group) => group.category));
    const headings = [...content.skills.map((group) => group.category), ...content.customSections.map((section) => section.title)];
    const own = texts(content).filter((text) => text && !headings.includes(text));
    expect(texts(starting).filter((text) => own.includes(text))).toEqual([]);
  });
});
