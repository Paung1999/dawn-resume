import { describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import { galleryTemplates } from "@/lib/template-registry";
import { LandingPage } from "@/pages/landing";

// jsdom has no ResizeObserver, which the template thumbnails use to scale themselves.
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });

const activeProof = () => [...document.querySelectorAll('mark[data-active="true"]')].map((mark) => mark.textContent);

describe("Landing page", () => {
  it("highlights the resume lines that prove the chosen requirement", async () => {
    const { user } = renderWithProviders(<LandingPage />);
    expect(activeProof()).toContain("Kafka");

    await user.click(screen.getByRole("button", { name: /Contract testing/ }));
    expect(activeProof()).toEqual(["Introduced contract testing across 12 internal services."]);
    expect(screen.getByText("Found in a past job, with a number to back it up.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /GraphQL/ }));
    expect(activeProof()).toEqual([]);
    expect(screen.getByText(/this is the first gap to close/)).toBeInTheDocument();
  });

  it("shows score parts that add up to the 79 it explains", () => {
    renderWithProviders(<LandingPage />);
    const table = screen.getByRole("table", { name: "Where the 79 comes from" });
    const rows = within(table).getAllByRole("row").slice(1);
    const total = rows.reduce((sum, row) => {
      const [weight, result] = within(row).getAllByRole("cell").map((cell) => parseInt(cell.textContent ?? "", 10));
      return sum + (weight * result) / 100;
    }, 0);
    expect(rows).toHaveLength(5);
    for (const row of rows) expect(row).toHaveTextContent(/\/100/);
    expect(screen.getByText("Match score out of 100")).toBeInTheDocument();
    expect(Math.round(total)).toBe(79);
  });

  it("lets the keyboard skip the header", async () => {
    const { user } = renderWithProviders(<LandingPage />);
    await user.tab();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("main")).toHaveFocus();
  });

  it("promises the number of templates the gallery really has", () => {
    renderWithProviders(<LandingPage />);
    expect(screen.getByRole("heading", { name: /Twenty templates/ })).toBeInTheDocument();
    expect(galleryTemplates()).toHaveLength(20);
  });

  it("shows four real templates, with their pictures", async () => {
    renderWithProviders(<LandingPage />);
    const section = document.getElementById("templates")!;
    const names = within(section).getAllByRole("listitem").map((item) => item.querySelector(":scope > p")!.textContent);
    expect(names).toHaveLength(4);
    for (const name of names) expect(galleryTemplates().map((template) => template.name)).toContain(name);
    await waitFor(() => expect(section.querySelectorAll(".template-thumbnail")).toHaveLength(4), { timeout: 5000 });
  });

  it("confirms a deleted account and clears the flag from the address", () => {
    window.history.replaceState(null, "", "/?account-deleted=1");
    renderWithProviders(<LandingPage />);
    expect(screen.getByRole("status")).toHaveTextContent("have been deleted");
    expect(window.location.search).toBe("");
  });
});
