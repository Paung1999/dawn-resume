import { Suspense } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { LoadBoundary } from "@/components/load-boundary";
import { lazyPage, preloadPage, preloadSignedInPages } from "@/lib/pages";

const page = (text: string) => ({ Page: () => <p>{text}</p> });

describe("Pages loaded when needed", () => {
  it("loads nothing until the page is wanted, whatever follows the address", () => {
    const jobs = vi.fn(async () => page("Jobs"));
    const settings = vi.fn(async () => page("Settings"));
    lazyPage("/app/jobs", jobs, "Page");
    lazyPage("/app/settings", settings, "Page");
    expect(jobs).not.toHaveBeenCalled();

    preloadPage("/app/jobs?stage=APPLIED#top");
    expect(jobs).toHaveBeenCalledTimes(1);
    expect(settings).not.toHaveBeenCalled();
  });

  it("loads the page at the current address straight away", () => {
    const home = vi.fn(async () => page("Home"));
    lazyPage(window.location.pathname, home, "Page");
    expect(home).toHaveBeenCalledTimes(1);
  });

  it("fetches signed-in pages in the background, and not when left before that", () => {
    vi.useFakeTimers();
    try {
      const reports = vi.fn(async () => page("Reports"));
      lazyPage("/app/reports", reports, "Page");
      preloadSignedInPages()();
      vi.runAllTimers();
      expect(reports).not.toHaveBeenCalled();
      preloadSignedInPages();
      vi.runAllTimers();
      expect(reports).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("A page that can't be downloaded", () => {
  beforeEach(() => { vi.spyOn(console, "error").mockImplementation(() => undefined); });
  afterEach(() => { vi.restoreAllMocks(); });

  it("says so and offers to reload, until another page is opened", async () => {
    const Broken = lazyPage("/broken", async () => { throw new Error("offline"); }, "Page");
    const view = (path: string) => <LoadBoundary resetKey={path}><Suspense fallback={<p>Loading</p>}>{path === "/broken" ? <Broken /> : <p>Another page</p>}</Suspense></LoadBoundary>;
    const { rerender } = render(view("/broken"));
    expect(await screen.findByRole("alert")).toHaveTextContent("This page didn't load");
    expect(screen.getByRole("button", { name: "Reload the page" })).toBeInTheDocument();

    rerender(view("/other"));
    expect(screen.getByText("Another page")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
