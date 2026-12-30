import type { MouseEvent } from "react";

/** The id every page's `<main>` needs, with `tabIndex={-1}` and a `scroll-mt` that clears the sticky header. */
export const MAIN_ID = "main-content";

/** The first thing the keyboard reaches: jumps past the header. Hidden until focused. */
export function SkipLink() {
  // Moves focus itself, so the address stays as it is. The password reset page keeps its token after the "#".
  const skip = (event: MouseEvent) => {
    event.preventDefault();
    document.getElementById(MAIN_ID)?.focus();
  };
  return (
    <a href={`#${MAIN_ID}`} onClick={skip} className="sr-only z-50 rounded-control bg-primary text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:px-4 focus:py-2 focus:outline-none focus:ring-2 focus:ring-ring">
      Skip to main content
    </a>
  );
}
