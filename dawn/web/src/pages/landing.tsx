import { lazy, Suspense, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { DawnLogo } from "@/components/dawn-logo";
import { Dee } from "@/components/dee";
import { NIGHT_FOCUS, PUBLIC_CONTAINER as CONTAINER, PublicHeader } from "@/components/public-header";
import { LandingSampleMatch } from "@/components/landing-sample-match";
import { ScoreParts } from "@/components/score-parts";
import { MAIN_ID, SkipLink } from "@/components/skip-link";
import { LoadBoundary } from "@/components/load-boundary";
import type { TemplateKey } from "@/lib/template-registry";
import { useNearScreen } from "@/lib/use-near-screen";
import { usePageTitle } from "@/lib/use-page-title";
import { cn } from "@/lib/utils";

// `landing-fade` (styles.css) fades a block in as it scrolls up from the bottom and out as it passes under the
// sticky nav. It only runs on the stacked (below lg) layout, in browsers with scroll-driven animations. Keep it to
// blocks shorter than the screen: a taller one would start fading out while it is still being read.
const FADE = "landing-fade";

// Anchor targets stop below the sticky nav.
const SECTION = "scroll-mt-16 py-16 sm:py-24 lg:scroll-mt-20 lg:py-[6.5rem]";
const HEADING = "text-balance text-[2rem] font-extrabold leading-[1.1] tracking-[-0.035em] sm:text-[2.75rem]";
const NIGHT_LINK = cn("rounded-lg text-slate-300 transition-colors hover:text-white", NIGHT_FOCUS);
const PRIMARY_BUTTON = cn(buttonVariants(), "h-[3.25rem] whitespace-nowrap bg-teal-300 px-7 text-slate-900 shadow-none hover:bg-teal-200 hover:opacity-100", NIGHT_FOCUS);
/** A heading on the left and its rows on the right. */
const SPLIT = "grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.89fr)] lg:gap-[4.5rem]";

const NAV_LINKS = [
  { href: "#score", label: "How scoring works" },
  { href: "#ai", label: "How we use AI" },
  { href: "#templates", label: "Templates" },
  { href: "#questions", label: "Questions" }
];

/** The sample resume's rule-based score. */
const SAMPLE_SCORE = { keywordAlignment: 88, skillsEvidence: 50, achievementsClarity: 79, structureReadability: 92, jobCoverage: 83 };

/** What the AI step does with one line of the sample resume. */
const REWORDING = [
  { name: "Her line", className: "text-slate-300", line: "Built the query planner behind the customer-facing analytics API." },
  { name: "Offered to her", className: "text-teal-300", line: <>Built the query planner behind the customer-facing <mark className="rounded-[3px] bg-teal-300 px-[3px] py-px text-slate-900">GraphQL</mark> analytics API.</> },
  { name: "Thrown away", className: "text-[#fdba8c]", line: <>Built a GraphQL API with <del>Apollo</del>, serving <del>2M queries a day</del>.</> }
];

const LandingTemplate = lazy(() => import("@/components/landing-template"));
/** Holds the place of a template's picture, so nothing moves when it arrives. */
const TEMPLATE_BLANK = <div className="border border-border bg-white" style={{ aspectRatio: "210 / 297" }} />;
// The names are written out here because looking them up would load every template.
const SHOWN_TEMPLATES: Array<{ key: TemplateKey; name: string }> = [
  { key: "bold_header", name: "Bold Header" }, { key: "executive", name: "Executive" }, { key: "timeline", name: "Timeline" }, { key: "studio", name: "Studio" }
];

const TRACKED_JOBS = [
  { title: "Senior Backend Engineer", company: "Marlow Freight", stage: "Interview", sent: "Tailored copy", note: "Follow up on 8 January", due: true },
  { title: "Platform Engineer", company: "Oakfield Energy", stage: "Applied", sent: "Tailored copy", note: "With cover letter" },
  { title: "Payments Engineer", company: "Union & Pike", stage: "Saved", sent: "Not sent yet", note: null }
];

const QUESTIONS = [
  { question: "Will this get me past the ATS?", answer: "Nobody can promise that, because every employer sets up its system differently. dawn shows how closely your resume answers the job description and what to fix first." },
  { question: "Can I start from a resume I already have?", answer: "Yes. Upload a PDF, DOCX or TXT file. dawn sorts it into sections and shows them beside your original text, so you can check before anything is saved. Your file is never changed." },
  { question: "Do I have to use the AI?", answer: "You never have to accept a suggestion. Nothing the AI writes reaches your resume until you choose it." },
  { question: "Can I delete everything?", answer: "Yes, from Settings. Deleting your account permanently removes your resumes, uploaded files, saved jobs, cover letters and reports." }
];

export function LandingPage() {
  usePageTitle();
  const [templatesRef, templatesNear] = useNearScreen<HTMLUListElement>();
  // Set by Settings after an account is deleted. The flag is removed from the address straight away
  // so a reload doesn't show the notice again.
  const [accountDeleted] = useState(() => new URLSearchParams(window.location.search).has("account-deleted"));
  useEffect(() => {
    if (accountDeleted) window.history.replaceState(null, "", "/");
  }, [accountDeleted]);

  return (
    <div id="top" className="public-site min-h-screen bg-card text-[1.0625rem] leading-relaxed text-foreground dark:bg-background">
      <SkipLink />
      <PublicHeader onLanding>
        <nav aria-label="Main" className="hidden gap-8 whitespace-nowrap text-base lg:flex">
          {NAV_LINKS.map((link) => <a key={link.href} href={link.href} className={NIGHT_LINK}>{link.label}</a>)}
        </nav>
        {/* Smaller on narrow phones, so both links fit beside the logo. */}
        <div className="ml-auto flex items-center gap-2 text-base max-[400px]:gap-1 max-[400px]:text-[0.9375rem] sm:gap-4">
          <Link to="/login" className={cn(NIGHT_LINK, "whitespace-nowrap px-2 py-2")}>Sign in</Link>
          <Link to="/register" className={cn(buttonVariants(), "whitespace-nowrap bg-white px-5 text-slate-900 max-[400px]:px-3 max-[400px]:text-[0.9375rem] shadow-none hover:bg-teal-100 hover:opacity-100", NIGHT_FOCUS)}>Get started</Link>
        </div>
      </PublicHeader>

      <main id={MAIN_ID} tabIndex={-1} className="scroll-mt-24 focus:outline-none">
        <section className="relative overflow-hidden bg-night text-slate-50">
          <div aria-hidden="true" className="absolute -bottom-[30rem] left-1/2 h-[60rem] w-[60rem] -translate-x-1/2 rounded-full bg-[#0e2a38] lg:ml-[22.5rem]" />
          <div aria-hidden="true" className="absolute -bottom-[21.875rem] left-1/2 h-[43.75rem] w-[43.75rem] -translate-x-1/2 rounded-full bg-[#11404a] lg:ml-[22.5rem]" />
          <div className={cn(CONTAINER, "relative")}>
            {accountDeleted && (
              <p role="status" className="-mb-4 mt-8 rounded-xl border border-teal-300/30 bg-teal-300/10 px-4 py-3 text-sm text-teal-100">
                Your dawn account and everything in it have been deleted.
              </p>
            )}
            <div className="grid grid-cols-[minmax(0,1fr)] gap-x-8 lg:grid-cols-[minmax(0,1.23fr)_minmax(0,1fr)] lg:items-end">
              <div className="pb-2 pt-10 sm:pt-16 lg:self-center lg:pb-20 lg:pt-[4.5rem]">
                <h1 className="text-balance text-[clamp(2.75rem,5.4vw,4.75rem)] font-extrabold leading-[1.02] tracking-[-0.045em]">
                  See exactly why your resume <span className="text-teal-300">fits the job</span>
                </h1>
                <p className="mt-7 max-w-[28.75rem] text-pretty text-lg leading-normal text-slate-300 sm:text-xl sm:leading-normal">
                  Paste a job description. dawn finds the proof in your resume, shows you what is missing, and explains the score.
                </p>
                <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-4">
                  <Link to="/register" className={PRIMARY_BUTTON}>Build your resume</Link>
                  <Link to="/register" state={{ from: "/app/resumes/new" }} className={cn("rounded py-2.5 underline decoration-1 underline-offset-[5px] hover:text-teal-300", NIGHT_FOCUS)}>Upload one you have</Link>
                </div>
              </div>
              <div className="flex justify-center pt-10 lg:pt-12">
                <Dee pose="found" label="Dee, dawn's rooster mascot, holding a resume with a highlighted line" className="w-[19rem] sm:w-[24rem] lg:w-[33.375rem]" />
              </div>
            </div>
          </div>
        </section>

        <section aria-label="Sample match check" className="bg-secondary dark:bg-card">
          <div className={cn(CONTAINER, "py-12 sm:pb-[5.5rem] sm:pt-[4.5rem]")}>
            <LandingSampleMatch />
          </div>
        </section>

        <section id="score" className={cn(CONTAINER, SECTION, SPLIT)}>
          <div className={FADE}>
            <h2 className={HEADING}>Where the 79 comes from</h2>
            <p className="mt-5 max-w-[23.75rem] text-pretty text-muted-foreground">Five parts, each with a fixed weight. A longer bar counts for more, and the filled part is what this resume earned.</p>
            <p className="mt-4 max-w-[23.75rem] text-pretty text-muted-foreground">With AI review on, these rules make up 40% of the final score and the AI 60%. The score is advice.</p>
          </div>
          <ScoreParts label="Where the 79 comes from" breakdown={SAMPLE_SCORE} />
        </section>

        <section id="ai" className="scroll-mt-16 bg-night text-slate-50 dark:border-y dark:border-white/10 lg:scroll-mt-20">
          <div className={cn(CONTAINER, "grid grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-10 pt-16 lg:grid-cols-[23.75rem_minmax(0,1fr)] lg:items-end lg:pt-[5.5rem]")}>
            <div className="lg:order-last lg:self-center lg:pb-[5.5rem]">
              <h2 className={cn(HEADING, "max-w-[20ch]")}>The AI can reword your work. It can't invent it.</h2>
              <dl className="mt-9 border-t border-slate-600">
                {REWORDING.map((row) => (
                  <div key={row.name} className="grid gap-x-6 gap-y-1 border-b border-slate-700 py-[1.125rem] sm:grid-cols-[8.125rem_minmax(0,1fr)]">
                    <dt className={cn("font-semibold", row.className)}>{row.name}</dt>
                    <dd className="text-slate-200">{row.line}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-5 text-pretty text-slate-300">A changed line goes in only if she accepts it. Tools and numbers she never wrote are removed before she sees them.</p>
            </div>
            <Dee pose="edit" label="Dee rewording one line of a resume with a pencil" className="mx-auto w-[17rem] lg:w-[23.375rem]" />
          </div>
        </section>

        <section id="templates" className={cn(CONTAINER, SECTION)}>
          <div className={cn(FADE, "grid gap-x-16 gap-y-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-end")}>
            <h2 className={cn(HEADING, "max-w-[22ch]")}>Twenty templates, seven steps, one clean PDF</h2>
            <p className="text-pretty text-muted-foreground">Switch template, color or font at any point without retyping.</p>
          </div>
          <ul ref={templatesRef} className="mt-11 grid grid-cols-2 gap-x-4 gap-y-7 sm:gap-7 lg:grid-cols-4">
            {SHOWN_TEMPLATES.map(({ key, name }) => (
              <li key={key} className="min-w-0">
                {templatesNear ? <LoadBoundary fallback={TEMPLATE_BLANK}><Suspense fallback={TEMPLATE_BLANK}><LandingTemplate templateKey={key} /></Suspense></LoadBoundary> : TEMPLATE_BLANK}
                <p className="mt-3 font-semibold">{name}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-secondary dark:bg-card">
          <div className={cn(CONTAINER, SECTION, SPLIT)}>
            <div className={FADE}>
              <h2 className={HEADING}>Know which resume you sent</h2>
              <p className="mt-5 max-w-[25rem] text-pretty text-muted-foreground">Track each job from Saved to Offer. dawn keeps the exact version you sent and reminds you when a follow-up is due.</p>
            </div>
            <table className="w-full table-fixed self-start border-t border-foreground text-left">
              <caption className="sr-only">Sample application tracker</caption>
              <thead className="sr-only"><tr><th scope="col">Job</th><th scope="col">Stage</th><th scope="col">Resume sent</th></tr></thead>
              <tbody>
                {TRACKED_JOBS.map((job) => (
                  <tr key={job.title} className="border-b border-panel-line align-top">
                    <th scope="row" className="w-[44%] py-[1.125rem] pr-3 font-normal">
                      <span className="block font-semibold">{job.title}</span>
                      <span className="block text-muted-foreground">{job.company}</span>
                    </th>
                    <td className="w-[23%] py-[1.125rem] pr-3">{job.stage}</td>
                    <td className="py-[1.125rem]">
                      {job.sent}
                      {job.note && <span className={cn("block", job.due ? "text-warning" : "text-muted-foreground")}>{job.note}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section id="questions" className={cn(CONTAINER, SECTION, SPLIT)}>
          <h2 className={cn(FADE, HEADING)}>Fair questions</h2>
          <div className="border-t border-foreground">
            {QUESTIONS.map((item, index) => (
              <details key={item.question} open={index === 0} className="group border-b">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-5 rounded py-[1.125rem] text-[1.1875rem] font-semibold leading-snug hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                  {item.question}
                  <Plus className="h-5 w-5 shrink-0 transition-transform group-open:rotate-45" aria-hidden="true" />
                </summary>
                <p className="-mt-2 max-w-[38.75rem] pb-[1.125rem] text-muted-foreground">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="bg-night text-slate-50 dark:border-t dark:border-white/10">
        <div className={cn(CONTAINER, "grid grid-cols-[minmax(0,1fr)] gap-x-12 pt-16 lg:grid-cols-[minmax(0,1fr)_25rem] lg:items-end lg:pt-[4.5rem]")}>
          <div className="pb-10 lg:pb-[4.5rem]">
            <h2 className={cn(HEADING, "max-w-[38.75rem] sm:text-[3.5rem]")}>Bring the job you want to apply for</h2>
            <Link to="/register" className={cn(PRIMARY_BUTTON, "mt-8")}>Build your resume</Link>
          </div>
          {/* Only the top of Dee shows, as if behind the line below. */}
          <div className="mx-auto h-[11.5rem] w-[17rem] overflow-hidden lg:h-[16.875rem] lg:w-full"><Dee pose="goodbye" label="Dee waving goodbye" className="w-full" /></div>
        </div>
        <div className="border-t border-slate-700">
          <div className={cn(CONTAINER, "flex flex-col gap-x-8 gap-y-3 py-5 text-base lg:flex-row lg:items-center lg:justify-between")}>
            <DawnLogo className="block w-[6.5rem]" />
            <nav aria-label="Footer" className="flex flex-wrap gap-x-8 gap-y-1">
              {NAV_LINKS.map((link) => <a key={link.href} href={link.href} className={cn(NIGHT_LINK, "py-2.5")}>{link.label}</a>)}
              <Link to="/login" className={cn(NIGHT_LINK, "py-2.5")}>Sign in</Link>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}
