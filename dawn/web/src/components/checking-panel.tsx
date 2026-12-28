import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Dee } from "@/components/dee";
import { PAGE_TITLE } from "@/components/page-layout";

/** The lines of the drawn resume. A number is the delay, in ms, before a highlight sweeps over that line. */
const LINES: Array<{ width: string; tone?: "title"; sweep?: number }> = [
  { width: "44%", tone: "title" }, { width: "30%" }, { width: "92%" }, { width: "84%", sweep: 300 }, { width: "88%" },
  { width: "70%", sweep: 1000 }, { width: "94%" }, { width: "60%", sweep: 1700 }
];

/** A report that is still being made: Dee reads a resume, and lines light up. `children` sit under what is being checked. */
export function CheckingPanel({ title, text, subject, detail, children }: { title: string; text: string; subject: string; detail?: string; children?: ReactNode }) {
  return (
    <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-x-14 bg-secondary px-5 sm:px-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.28fr)]">
      <div className="py-10 lg:self-center lg:py-14">
        <div role="status">
          <h1 className={PAGE_TITLE}>{title}</h1>
          <p className="mt-3 max-w-[26.25rem] text-lg text-muted-foreground">{text}</p>
        </div>
        <div className="mt-7 max-w-[26.25rem] border-t border-panel-line pt-4">
          <p className="break-words font-semibold">{subject}</p>
          {detail && <p className="break-words text-muted-foreground">{detail}</p>}
        </div>
        {children}
      </div>
      <div aria-hidden="true" className="flex flex-col items-center lg:self-end lg:pt-14">
        <Dee pose="reading" className="w-44 lg:w-[17.375rem]" />
        <div className="h-44 w-full overflow-hidden bg-white px-6 pt-8 lg:h-[16.875rem] lg:px-12 lg:pt-10">
          {LINES.map(({ width, tone, sweep }, index) => (
            <div key={index} className="relative mb-5 h-2.5" style={{ width }}>
              {sweep !== undefined && <span className="checking-sweep absolute -inset-x-2 -inset-y-[7px] rounded-[3px] bg-teal-300" style={{ animationDelay: `${sweep}ms` }} />}
              <span className={cn("absolute inset-0 rounded-full", tone === "title" ? "bg-night" : sweep !== undefined ? "bg-teal-700" : "bg-slate-300")} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
