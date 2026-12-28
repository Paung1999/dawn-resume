import { useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ExamplePaper } from "@/components/example-paper";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { exampleFields, exampleLayout, exampleResumes, experienceLabel, findExample, resumeFromExample, startingPageContent, type ExampleField, type ExampleResume } from "@/lib/example-resumes";
import { api, ApiError } from "@/lib/api";
import type { BuilderArrivalState } from "@/lib/types";
import { usePageTitle } from "@/lib/use-page-title";
import { cn } from "@/lib/utils";

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const TITLE = "text-balance text-3xl font-semibold leading-tight tracking-tight sm:text-4xl lg:text-[2.5rem]";
const HEADING = "text-[1.375rem] font-semibold leading-tight";

const filters: Array<{ key: ExampleField | "all"; label: string }> = [{ key: "all", label: "All" }, ...exampleFields];
const cards = exampleResumes.map((example) => ({ example, layout: exampleLayout(example) }));

export function ExamplesPage() {
  usePageTitle("Resume examples");
  const [search, setSearch] = useState("");
  const [field, setField] = useState<ExampleField | "all">("all");
  const searchRef = useRef<HTMLInputElement>(null);
  const wanted = search.trim().toLowerCase();
  const visible = cards.filter(({ example }) => (field === "all" || example.field === field) && example.role.toLowerCase().includes(wanted));

  const showAll = () => {
    setSearch("");
    setField("all");
    searchRef.current?.focus();
  };

  return (
    <div>
      <h1 className={TITLE}>Resume examples</h1>
      <p className="mt-2.5 max-w-[60ch] text-pretty text-lg text-muted-foreground">See a finished resume for your kind of work, and why it works. The people and companies are invented.</p>

      <div className="mt-7 max-w-[32.5rem] space-y-1.5">
        <Label htmlFor="example-search" className="block font-semibold">Search by job</Label>
        <Input ref={searchRef} id="example-search" type="search" className="h-[3.125rem] text-base" value={search} onChange={(event) => setSearch(event.target.value)} autoComplete="off" />
      </div>

      <div role="group" aria-label="Filter by field" className="mt-4 flex flex-wrap gap-x-6 border-b border-foreground">
        {filters.map(({ key, label }) => (
          <button key={key} type="button" aria-pressed={key === field} onClick={() => setField(key)} className={cn("h-[2.875rem] border-y-[3px] border-transparent", FOCUS, key === field ? "border-b-brand font-semibold text-foreground" : "text-muted-foreground hover:text-foreground")}>{label}</button>
        ))}
      </div>
      <p role="status" className="sr-only">{visible.length} {visible.length === 1 ? "example" : "examples"}</p>

      {visible.length ? (
        <ul className="mt-7 grid grid-cols-2 gap-x-4 gap-y-9 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-7">
          {visible.map(({ example, layout }) => (
            <li key={example.key} className="min-w-0">
              <Link to={`/app/examples/${example.key}`} className={cn("group block", FOCUS)}>
                <span className="block bg-secondary px-3 pt-3 sm:px-[1.125rem] sm:pt-[1.125rem]" aria-hidden="true">
                  <span className="pointer-events-none block aspect-[1/1.08] overflow-hidden bg-white"><ExamplePaper content={example.content} layout={layout} thumbnail /></span>
                </span>
                <span className="mt-3 block text-lg font-semibold leading-snug underline-offset-4 group-hover:underline group-focus-visible:underline">{example.role}</span>
                <span className="block text-muted-foreground">{experienceLabel(example)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-9">
          <h2 className={HEADING}>No example for that job yet</h2>
          <p className="mt-1.5 text-muted-foreground">Try a shorter word, or look at a job with similar tasks.</p>
          <Button type="button" variant="outline" className="mt-4 text-base" onClick={showAll}>Show all examples</Button>
        </div>
      )}

      <div className="mt-16 flex flex-wrap items-center justify-between gap-x-8 gap-y-4 border-t border-foreground pt-6">
        <div>
          <h2 className={HEADING}>Know what you want to write?</h2>
          <p className="mt-1 text-muted-foreground">Choose a template and start with a blank resume.</p>
        </div>
        <Link to="/app/resumes/new" className={cn(buttonVariants({ variant: "outline" }), "text-base")}>Choose a template</Link>
      </div>
    </div>
  );
}

function AllExamplesLink() {
  return <Link to="/app/examples" className={cn("-my-2.5 inline-block rounded py-2.5 text-muted-foreground underline underline-offset-4 hover:text-foreground", FOCUS)}>All examples</Link>;
}

export function ExampleDetailPage() {
  const example = findExample(useParams().key);
  usePageTitle(example ? `${example.role} resume example` : "Example not found");
  if (!example) {
    return (
      <div>
        <AllExamplesLink />
        <h1 className={cn(TITLE, "mt-4")}>There is no example here</h1>
        <p className="mt-2 text-muted-foreground">It may have been renamed. Choose another from the list.</p>
      </div>
    );
  }
  return <ExampleDetail key={example.key} example={example} />;
}

function ExampleDetail({ example }: { example: ExampleResume }) {
  const { content, notes } = example;
  const layout = useMemo(() => exampleLayout(example), [example]);
  const starting = useMemo(() => startingPageContent(example), [example]);
  const [view, setView] = useState<"finished" | "starting">("finished");
  const [chosen, setChosen] = useState(0);
  const paperRef = useRef<HTMLDivElement>(null);
  const showStarting = view === "starting" && starting !== undefined;
  const firstName = content.contact.name.split(" ")[0];

  const navigate = useNavigate();
  const create = useMutation({
    mutationFn: () => api.createBuilderResume(resumeFromExample(example)),
    onSuccess: (resume) => navigate(`/app/resumes/${resume.id}/build/heading`, {
      state: { notice: `Started from the ${example.role.toLowerCase()} example. ${example.hints ? "Hints in the empty boxes show what to write. They never appear on your resume." : "The sections are ready for you to fill in."}` } satisfies BuilderArrivalState
    })
  });

  // Beside the list the resume is in view already. On smaller screens it is below.
  const showPaper = () => paperRef.current?.scrollIntoView({ block: "start" });

  return (
    <div>
      <AllExamplesLink />
      <div className="mt-4 flex flex-wrap items-end justify-between gap-x-12 gap-y-5">
        <div>
          <h1 className={TITLE}>{example.role} resume example</h1>
          <p className="mt-2 max-w-[68ch] text-pretty text-muted-foreground">
            {experienceLabel(example)}. {content.contact.name} and the employers are invented.{content.certifications.length > 0 && " Licenses and the bodies that issue them are real."}
          </p>
        </div>
        <Button type="button" size="lg" className="text-base" aria-disabled={create.isPending} onClick={() => { if (!create.isPending) create.mutate(); }}>{create.isPending ? "Creating your resume..." : "Use this structure"}</Button>
      </div>
      {!notes && <p className="mt-2 max-w-[68ch] text-muted-foreground">dawn copies only the sections and skill headings. {firstName}’s jobs and results stay here.</p>}
      {create.error && <p role="alert" className="mt-3 text-danger">{create.error instanceof ApiError ? create.error.message : "Could not start your resume. Try again."}</p>}

      <div className="-mx-5 mt-8 bg-secondary px-5 py-8 sm:-mx-8 sm:px-8 sm:py-12">
        <div className={cn("grid grid-cols-[minmax(0,1fr)] gap-10", notes ? "lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-14" : "mx-auto max-w-[42rem]")}>
          {notes && (
            <div>
              <h2 className={HEADING}>Why it works</h2>
              <p className="mb-4 mt-1 text-muted-foreground">Choose a reason to see it on the resume.</p>
              <ul className="border-t border-foreground">
                {notes.map((note, index) => {
                  const active = !showStarting && index === chosen;
                  return (
                    <li key={note.title} className={cn("border-b border-panel-line", active && "bg-card")}>
                      <button type="button" aria-pressed={active} onClick={() => { setChosen(index); setView("finished"); }} className={cn("block w-full px-3.5 py-4 text-left hover:bg-card focus-visible:ring-inset", FOCUS)}>
                        <span className="block text-lg font-semibold leading-snug">{note.title}</span>
                        <span className="mt-0.5 block text-muted-foreground">{note.text}</span>
                      </button>
                      {active && <Button type="button" variant="outline" className="mx-3.5 mb-4 lg:hidden" onClick={showPaper}>Show on the resume</Button>}
                    </li>
                  );
                })}
              </ul>

              <div className="mt-8 border-t border-foreground pt-5">
                <h2 className={HEADING}>What dawn copies</h2>
                <p className="mt-1.5 max-w-[46ch] text-muted-foreground">Only the sections, skill headings and writing hints. {firstName}’s jobs and results stay here, so nothing untrue ends up in your resume.</p>
                <button type="button" onClick={() => { setView("starting"); if (!window.matchMedia("(min-width: 1024px)").matches) showPaper(); }} className={cn("mt-1 min-h-11 rounded font-semibold text-brand underline underline-offset-4 hover:text-foreground", FOCUS)}>See your starting page</button>
              </div>
            </div>
          )}

          <div ref={paperRef} className="min-w-0 scroll-mt-24">
            {starting && (
              <div role="group" aria-label="Resume view" className="mb-[1.125rem] flex overflow-hidden rounded-control border border-foreground">
                {([["finished", "Finished example"], ["starting", "Your starting page"]] as const).map(([key, label]) => (
                  <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)} className={cn("min-h-[2.875rem] min-w-0 flex-1 px-1.5 font-semibold focus-visible:ring-inset", FOCUS, view === key ? "bg-foreground text-background" : "bg-field hover:bg-accent")}>{label}</button>
                ))}
              </div>
            )}
            <section aria-label={showStarting ? "Your starting page" : "Example resume"} className="shadow-xl shadow-slate-900/15">
              <ExamplePaper content={showStarting ? starting : content} layout={layout} hints={showStarting} phrases={showStarting ? undefined : notes?.[chosen]?.phrases} />
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
