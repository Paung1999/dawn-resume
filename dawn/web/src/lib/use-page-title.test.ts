import { renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import indexHtml from "../../index.html?raw";
import { HOME_TITLE, usePageTitle } from "@/lib/use-page-title";

it("names the page in the browser tab, and uses the same home title before and after the app loads", () => {
  const { rerender } = renderHook(({ title }: { title?: string }) => usePageTitle(title), { initialProps: { title: "Settings" } as { title?: string } });
  expect(document.title).toBe("Settings · dawn");
  rerender({ title: undefined });
  expect(document.title).toBe(HOME_TITLE);
  expect(indexHtml).toContain(`<title>${HOME_TITLE}</title>`);
});
