/** "smooth" unless the user asked the OS to reduce motion. CSS can't override an explicit scrollIntoView behavior, so JS callers use this. */
export function scrollBehavior(): ScrollBehavior {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}
