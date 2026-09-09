import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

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

