import { useEffect, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Ties a field to the error and the hint about it, so screen readers read them with the field. Pass `error` only while it is about this field. */
export function describeField({ error, hint }: { error?: string | false; hint?: string | false }) {
  return {
    "aria-invalid": error ? true : undefined,
    "aria-describedby": [error, hint].filter(Boolean).join(" ") || undefined
  };
}

/**
 * An error that is read out when it appears. With an `id`, focus goes to the first field that `describeField` marks as wrong.
 * A control that only has the id in `aria-describedby`, such as an upload button, gets focus back if it lost it while it was disabled.
 */
export function FormError({ id, plain, className, children }: { id?: string; /** Text only, without the box. */ plain?: boolean; className?: string; children?: ReactNode }) {
  useEffect(() => {
    if (!children || !id) return;
    const described = [...document.querySelectorAll<HTMLElement>(`[aria-describedby~="${id}"]`)];
    const active = document.activeElement as HTMLElement | null;
    if (active && described.includes(active)) return;
    const target = described.find((field) => field.getAttribute("aria-invalid") === "true") ?? (active === document.body ? described[0] : undefined);
    target?.focus();
  }, [id, children]);
  return children ? <p id={id} role="alert" className={cn("text-danger", !plain && "rounded-control bg-danger-soft px-3 py-2", className)}>{children}</p> : null;
}
