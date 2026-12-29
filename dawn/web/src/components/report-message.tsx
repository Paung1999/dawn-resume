import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { OutOf100 } from "@/components/out-of";

/** The link back, above every report. */
export function AllChecksLink() {
  return <Link to="/app/check#past-checks" className="-my-2.5 inline-block rounded py-2.5 text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">All checks</Link>;
}

/** What a report shows when there are no results: still running, failed or cancelled. */
export function ReportMessage({ title, children }: { title: string; children: ReactNode }) {
  return <div className="mt-8 bg-secondary px-5 py-10 sm:px-8"><h2 className="text-[1.375rem] font-semibold leading-tight">{title}</h2>{children}</div>;
}

/** The score, title and buttons at the top of a report. */
export function ReportHeader({ score, title, detail, children }: { score?: number | null; title: string; detail: string; children?: ReactNode }) {
  return (
    <div className="mt-4 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
      <div className="flex min-w-0 flex-wrap items-center gap-x-8 gap-y-3">
        {score !== undefined && <p className="py-1 text-[5rem] font-semibold leading-[0.85] tracking-tight tabular-nums sm:text-[6rem]"><span className="sr-only">Score: </span>{score ?? "—"}{score !== null && <OutOf100 className="ml-1 text-2xl" />}</p>}
        <div className="min-w-0 flex-1 basis-64">
          <h1 className="text-balance break-words text-3xl font-semibold leading-tight tracking-tight sm:text-4xl lg:text-[2.5rem]">{title}</h1>
          <p className="mt-1.5 break-words text-muted-foreground">{detail}</p>
        </div>
      </div>
      {children && <div className="flex shrink-0 flex-wrap gap-3">{children}</div>}
    </div>
  );
}
