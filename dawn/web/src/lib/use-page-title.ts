import { useEffect } from "react";

const APP_NAME = "dawn";

/** Sets the browser tab title so each page is distinguishable in tabs, history, and screen readers. */
export function usePageTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : `${APP_NAME} — AI resume intelligence`;
  }, [title]);
}
