import { cn } from "@/lib/utils";

/** What a score is out of. Every score in dawn runs from 0 to 100. Goes right after the number, or after a column's name. */
export function OutOf100({ className }: { className?: string }) {
  return (
    <>
      <span aria-hidden="true" className={cn("font-normal tracking-normal text-muted-foreground", className)}>/100</span>
      <span className="sr-only"> out of 100</span>
    </>
  );
}
