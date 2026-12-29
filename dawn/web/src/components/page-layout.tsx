import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

/** Shared text styles for signed-in pages, so every page has the same scale: page title, section title, row title. */
export const PAGE_TITLE = "text-balance text-3xl font-semibold leading-tight tracking-tight sm:text-4xl lg:text-[2.5rem]";
export const SECTION_TITLE = "text-[1.375rem] font-semibold leading-tight";

/** The link above a page's title, to the page it belongs to. */
export function BackLink({ to, children, className }: { to: string; children: string; className?: string }) {
  return <Link to={to} className={cn("-my-2.5 inline-block rounded py-2.5 text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}>{children}</Link>;
}
