import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// The radius names added in tailwind.config.js, so a later rounded-* class still replaces them.
const twMerge = extendTailwindMerge({ extend: { theme: { radius: ["control", "panel"] } } });

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(new Date(value));
}

export function scoreLabel(score?: number | null) {
  if (score === undefined || score === null) return "—";
  if (score >= 80) return "Strong match";
  if (score >= 60) return "Promising";
  return "Needs work";
}


/** Saves a downloaded file (such as a PDF) to the user's device. */
export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
