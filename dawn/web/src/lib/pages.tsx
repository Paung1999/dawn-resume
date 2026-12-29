import { lazy, type ComponentType } from "react";
import { matchPath } from "react-router-dom";

const pages: Array<{ path: string; load: () => Promise<unknown> }> = [];

/** Starts downloading a page. If it fails, opening the page tries again and shows the problem. */
function preload(wanted: (path: string) => boolean) {
  for (const page of pages) if (wanted(page.path)) page.load().catch(() => undefined);
}

/** Starts downloading the page at an address, so it is ready sooner. */
export function preloadPage(address: string) {
  const { pathname } = new URL(address, window.location.origin);
  preload((path) => Boolean(matchPath(path, pathname)));
}

/** Fetches the signed-in pages while the browser has nothing else to do, so opening them is instant. */
export function preloadSignedInPages() {
  const start = () => preload((path) => path.startsWith("/app"));
  if (!window.requestIdleCallback) {
    const timer = window.setTimeout(start, 2000);
    return () => window.clearTimeout(timer);
  }
  const request = window.requestIdleCallback(start, { timeout: 5000 });
  return () => window.cancelIdleCallback(request);
}

/**
 * A page whose code is downloaded when it is first opened, so a first visit doesn't load the whole app.
 * The page at the current address starts at once, instead of waiting for the session to be restored.
 */
export function lazyPage<Name extends string>(path: string, load: () => Promise<Record<Name, ComponentType>>, name: Name) {
  pages.push({ path, load });
  if (matchPath(path, window.location.pathname)) load().catch(() => undefined);
  return lazy(async () => ({ default: (await load())[name] }));
}
