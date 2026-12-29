import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type RequirementId = "go" | "kafka" | "contract" | "mentor" | "graphql";

const REQUIREMENTS: Array<{ id: RequirementId; label: string; found: boolean; why: string }> = [
  { id: "go", label: "Go or TypeScript", found: true, why: "Found in a past job and in the skills list." },
  { id: "kafka", label: "Event streaming with Kafka", found: true, why: "Found in the current job, with a result, and in the skills list." },
  { id: "contract", label: "Contract testing", found: true, why: "Found in a past job, with a number to back it up." },
  { id: "mentor", label: "Mentor engineers", found: true, why: "Found in the current job." },
  { id: "graphql", label: "GraphQL", found: false, why: "Not found. It is required, so this is the first gap to close, if she has used it." }
];

function ResumeHeading({ children }: { children: ReactNode }) {
  return <p className="mb-2.5 mt-5 border-b border-slate-900 pb-[5px] text-[15px] font-semibold text-slate-900">{children}</p>;
}

function ResumeJob({ title, dates, children }: { title: string; dates: string; children: ReactNode }) {
  return (
    <div className="mb-3">
      <div className="flex justify-between gap-4">
        <strong className="font-semibold">{title}</strong>
        <span className="shrink-0 text-slate-600">{dates}</span>
      </div>
      <ul className="mt-1 list-disc space-y-[3px] pl-[18px]">{children}</ul>
    </div>
  );
}

/**
 * The landing page's worked example: pick a job requirement and the lines of the resume that prove it light up.
 * The person, job and score are fictional. The resume is Priya's from lib/template-samples.ts, shortened.
 */
export function LandingSampleMatch() {
  const [selected, setSelected] = useState<RequirementId>("kafka");
  const why = REQUIREMENTS.find((item) => item.id === selected)!.why;

  // Every matched line has a pale mint tint; the chosen requirement's lines turn full dawn teal.
  const proof = (id: RequirementId, text: string) => (
    <mark
      data-active={selected === id}
      className={cn("-mx-[3px] box-decoration-clone rounded-[3px] px-[3px] py-0.5 text-slate-900 transition-colors", selected === id ? "bg-teal-300" : "bg-teal-100/70")}
    >
      {text}
    </mark>
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.71fr)] lg:gap-14">
      <div>
        <h2 className="text-[1.75rem] font-bold leading-tight tracking-[-0.025em]">Senior Backend Engineer</h2>
        <p className="mt-1.5 text-muted-foreground">What the job asks for, and where the proof is.</p>
        <ul aria-label="Requirements" className="mt-2.5 border-t border-panel-line">
          {REQUIREMENTS.map((item) => {
            const active = item.id === selected;
            return (
              <li key={item.id} className="border-b border-panel-line">
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelected(item.id)}
                  className={cn(
                    "flex min-h-[3.25rem] w-full items-center justify-between gap-4 px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                    active ? "bg-card font-semibold dark:bg-white/10" : "hover:bg-card/60 dark:hover:bg-white/5"
                  )}
                >
                  <span>{item.label}</span>
                  <span className={cn("shrink-0 text-[0.9375rem] font-medium", item.found ? "text-brand" : "text-warning")}>{item.found ? "Found" : "Missing"}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <p aria-live="polite" className="mt-4 min-h-[3.25rem] text-base text-muted-foreground">{why}</p>
        <div className="mt-4 flex items-center gap-5">
          <p className="text-[5.5rem] font-bold leading-[0.9] tracking-[-0.05em]">79</p>
          <div>
            <p className="font-semibold">Match score out of 100</p>
            <a href="#score" className="rounded font-semibold text-brand underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">See how it adds up</a>
          </div>
        </div>
      </div>

      {/* Resume paper is never themed: it stays white in dark mode. */}
      <article aria-label="Sample resume" className="self-start bg-white px-5 py-7 text-[13px] leading-[1.55] text-slate-900 sm:px-11 sm:py-10 sm:text-sm sm:leading-[1.55]">
        <p className="text-[1.75rem] font-bold leading-tight tracking-tight text-slate-900">Priya Nair</p>
        <p className="mt-0.5 text-[15px]">Senior Software Engineer</p>
        <p className="mt-1.5 flex flex-wrap gap-x-[18px] text-[13px] text-slate-600">
          <span>Seattle, WA</span><span>priya.nair@example.com</span><span>github.com/priyanair</span>
        </p>

        <ResumeHeading>Experience</ResumeHeading>
        <ResumeJob title="Senior Software Engineer, Brightwave Payments" dates="2022 to now">
          <li>Lead a team of five building the card authorisation service, handling 40k requests per second.</li>
          <li>{proof("kafka", "Moved settlement jobs to event streaming, cutting reconciliation from hours to minutes.")}</li>
          <li>{proof("mentor", "Mentor four engineers and run the team's weekly design review.")}</li>
        </ResumeJob>
        <ResumeJob title="Software Engineer II, Tidewater Analytics" dates="2019 to 2022">
          <li>Built the query planner behind the customer-facing analytics API.</li>
          <li>Reduced p95 dashboard load time from 3.2 s to 900 ms.</li>
          <li>{proof("contract", "Introduced contract testing across 12 internal services.")}</li>
        </ResumeJob>
        <ResumeJob title="Software Engineer, Kestrel Labs" dates="2017 to 2019">
          <li>{proof("go", "Shipped features for a B2B scheduling product in TypeScript and Go.")}</li>
        </ResumeJob>

        <ResumeHeading>Skills</ResumeHeading>
        <p><strong className="font-semibold">Languages:</strong> {proof("go", "Go, TypeScript")}, Python, SQL</p>
        <p><strong className="font-semibold">Infrastructure:</strong> Kubernetes, {proof("kafka", "Kafka")}, PostgreSQL, AWS</p>
        <p><strong className="font-semibold">Practices:</strong> System design, Observability, Code review</p>
      </article>
    </div>
  );
}
