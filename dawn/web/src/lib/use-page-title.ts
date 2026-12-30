import { useEffect } from "react";

const APP_NAME = "dawn";
/** The home page's title. index.html has the same one, for before the app loads. */
export const HOME_TITLE = `${APP_NAME} — Build, check and tailor your resume`;

/** Sets the browser tab title so each page is distinguishable in tabs, history, and screen readers. */
export function usePageTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : HOME_TITLE;
  }, [title]);
}
