import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { DawnLogo } from "@/components/dawn-logo";
import { NIGHT_FOCUS, PUBLIC_CONTAINER as CONTAINER, PublicHeader } from "@/components/public-header";
import { LandingSampleMatch } from "@/components/landing-sample-match";
import { layoutForTemplate, TemplateThumbnail, thumbnailContentFor } from "@/components/template-gallery";
import { getTemplateDef, type TemplateKey } from "@/lib/template-registry";
import { DEFAULT_BUILDER_LAYOUT } from "@/lib/types";
import { usePageTitle } from "@/lib/use-page-title";
import { cn } from "@/lib/utils";

// `landing-fade` (styles.css) fades a block in as it scrolls up from the bottom and out as it passes under the
// sticky nav. It only runs on the stacked (below lg) layout, in browsers with scroll-driven animations. Keep it to
// blocks shorter than the screen: a taller one would start fading out while it is still being read.
const FADE = "landing-fade";

// Anchor targets stop below the sticky nav.
const SECTION = "scroll-mt-16 py-16 sm:py-24 lg:scroll-mt-20 lg:py-28";
const HEADING = "text-balance text-[2rem] font-extrabold leading-[1.08] tracking-[-0.03em] sm:text-[2.75rem] lg:text-5xl";
const NIGHT_HEADING = "text-balance text-[2.125rem] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-5xl lg:text-6xl";
const NIGHT_LINK = cn("rounded-lg text-slate-300 transition-colors hover:text-white", NIGHT_FOCUS);
const PRIMARY_BUTTON = cn(buttonVariants({ size: "lg" }), "rounded-full bg-teal-300 font-semibold text-slate-900 shadow-none hover:bg-teal-200 hover:opacity-100", NIGHT_FOCUS);

const NAV_LINKS = [
  { href: "#score", label: "How scoring works" },
  { href: "#ai", label: "How we use AI" },
  { href: "#templates", label: "Templates" },
  { href: "#questions", label: "Questions" }
];

/** The sample resume's rule-based score. Weights match OVERALL_WEIGHTS in api/src/services/analysis/scoring.ts. */
const SCORE_PARTS = [
  { name: "Keywords", detail: "The job's terms found in your resume. Required ones count most.", weight: 35, result: 88 },
  { name: "Skills in use", detail: "Full credit when a job shows the skill, less when it is only listed.", weight: 20, result: 50 },
  { name: "Results", detail: "Lines that open with an action and include a number.", weight: 15, result: 79 },
  { name: "Structure", detail: "The expected sections, at a sensible length.", weight: 15, result: 92 },
  { name: "Job coverage", detail: "How many lines of the job post your resume answers.", weight: 15, result: 83 }
];
const LARGEST_WEIGHT = Math.max(...SCORE_PARTS.map((part) => part.weight));

const SHOWN_TEMPLATES: TemplateKey[] = ["bold_header", "executive", "timeline", "studio", "clarity", "portrait"];

const TRACKED_JOBS = [
  { title: "Senior Backend Engineer", company: "Marlow Freight", stage: "Interview", sent: "Tailored copy", note: "Follow up on 8 January" },
  { title: "Platform Engineer", company: "Oakfield Energy", stage: "Applied", sent: "Tailored copy", note: "With cover letter" },
  { title: "Payments Engineer", company: "Union & Pike", stage: "Saved", sent: null, note: "Not sent yet" }
];

const QUESTIONS = [
  { question: "Will this get me past the ATS?", answer: "Nobody can promise that, because every employer sets up its system differently. dawn shows how closely your resume answers the job description and what to fix first." },
  { question: "Can I start from a resume I already have?", answer: "Yes. Upload a PDF, DOCX or TXT file. dawn sorts it into sections and shows them beside your original text, so you can check before anything is saved. Your file is never changed." },
  { question: "Do I have to use the AI?", answer: "You never have to accept a suggestion. Nothing the AI writes reaches your resume until you choose it." },
  { question: "Can I delete everything?", answer: "Yes, from Settings. Deleting your account permanently removes your resumes, uploaded files, saved jobs, cover letters and reports." }
];

function SectionIntro({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className={cn(FADE, "mb-10 grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)] lg:items-end lg:gap-16")}>
      <h2 className={cn(HEADING, "max-w-[20ch]")}>{title}</h2>
      <p className="text-pretty text-muted-foreground">{children}</p>
    </div>
  );
}

/** The brand's horizon: a thin mint-to-sky line that fades in from the sides. */
function Horizon() {
  return <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-[linear-gradient(90deg,transparent,#00F0D4_30%,#00BCE8_70%,transparent)]" />;
}

/** Soft teal light rising from the bottom edge of a Night section. */
function Glow() {
  return <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_22rem_at_50%_100%,rgb(0_240_212/0.16),transparent_70%)]" />;
}

export function LandingPage() {
  usePageTitle();
  // Set by Settings after an account is deleted. The flag is removed from the address straight away
  // so a reload doesn't show the notice again.
  const [accountDeleted] = useState(() => new URLSearchParams(window.location.search).has("account-deleted"));
  useEffect(() => {
    if (accountDeleted) window.history.replaceState(null, "", "/");
  }, [accountDeleted]);

  return (
    <div id="top" className="public-site min-h-screen bg-card text-[1.0625rem] leading-relaxed text-foreground dark:bg-background">
      <PublicHeader onLanding>
        <nav aria-label="Main" className="hidden gap-8 whitespace-nowrap text-[0.9375rem] lg:flex">
          {NAV_LINKS.map((link) => <a key={link.href} href={link.href} className={NIGHT_LINK}>{link.label}</a>)}
        </nav>
        <div className="ml-auto flex items-center gap-2 text-[0.9375rem] sm:gap-4">
          <Link to="/login" className={cn(NIGHT_LINK, "whitespace-nowrap px-2 py-2")}>Sign in</Link>
          <Link to="/register" className={cn(buttonVariants({ size: "sm" }), "whitespace-nowrap rounded-full bg-white px-4 font-semibold text-slate-900 shadow-none hover:bg-teal-100 hover:opacity-100", NIGHT_FOCUS)}>Get started</Link>
        </div>
      </PublicHeader>

      <main>
        <section className="relative bg-night text-slate-100">
          <Glow />
          <div className={cn(CONTAINER, "relative pb-14 pt-10 sm:pb-20 sm:pt-16 lg:pb-24 lg:pt-20")}>
            {accountDeleted && (
              <p role="status" className="mb-8 rounded-xl border border-teal-300/30 bg-teal-300/10 px-4 py-3 text-sm text-teal-100">
                Your dawn account and everything in it have been deleted.
              </p>
            )}
            <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-end lg:gap-16">
              <h1 className={cn(FADE, "text-balance text-[2.75rem] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-6xl lg:text-7xl xl:text-[5.25rem]")}>
                See exactly why your resume <span className="bg-gradient-to-r from-[#00F0D4] to-[#00BCE8] box-decoration-clone bg-clip-text text-transparent">fits the job</span>
              </h1>
              <div className={FADE}>
                <p className="text-pretty text-lg leading-normal text-slate-300 lg:text-[1.1875rem]">
                  Paste a job description. dawn finds the proof in your resume, shows you what is missing, and explains the score.
                </p>
                <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                  <Link to="/register" className={PRIMARY_BUTTON}>Build your resume</Link>
                  <Link to="/register" className={cn("rounded py-3 text-base text-slate-100 underline decoration-1 underline-offset-[5px] hover:text-teal-300", NIGHT_FOCUS)}>Upload one you have</Link>
                </div>
              </div>
            </div>
          </div>
          <Horizon />
        </section>

        <section aria-label="Sample match check" className="bg-secondary dark:bg-card">
          <div className={cn(CONTAINER, "py-10 sm:py-14")}>
            <LandingSampleMatch />
          </div>
        </section>

        <section id="score" className={cn(CONTAINER, SECTION)}>
          <SectionIntro title="Where the 79 comes from">
            Five parts, each with a fixed weight. A longer bar counts for more, and the filled part is what this resume earned.
          </SectionIntro>
          <table className="w-full border-t border-foreground text-left">
            <thead className="text-sm text-muted-foreground">
              <tr className="border-b">
                <th scope="col" className="w-[52%] py-3 pr-4 font-normal sm:w-[46%]">What dawn checks</th>
                <th scope="col" className="py-3 pr-4 font-normal">Weight</th>
                <th scope="col" className="w-14 py-3 text-right font-normal sm:w-[12%]">Result</th>
              </tr>
            </thead>
            <tbody>
              {SCORE_PARTS.map((part) => (
                <tr key={part.name} className="border-b last:border-b-0">
                  <th scope="row" className="py-4 pr-4 font-normal">
                    <span className="block text-lg font-semibold leading-snug">{part.name}</span>
                    <span className="mt-0.5 block text-sm text-muted-foreground sm:text-base">{part.detail}</span>
                  </th>
                  <td className="py-4 pr-4">
                    <div className="h-3 overflow-hidden rounded-full bg-secondary" style={{ width: `${(part.weight / LARGEST_WEIGHT) * 100}%` }}>
                      <div className="h-full rounded-full bg-brand" style={{ width: `${part.result}%` }} />
                    </div>
                    <span className="mt-1.5 block text-sm text-muted-foreground">{part.weight}%</span>
                  </td>
                  <td className="py-4 text-right text-2xl font-bold tabular-nums">{part.result}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-7 max-w-[68ch] text-base text-muted-foreground">
            This sample uses dawn's rules alone. With AI review on, the rules make up 40% of the final score and the AI 60%. The score is advice. It can't predict what a particular employer's system will do.
          </p>
        </section>

        <section id="ai" className="scroll-mt-16 bg-night text-slate-100 dark:border-y dark:border-white/10 lg:scroll-mt-20">
          <div className={cn(CONTAINER, SECTION)}>
            <div className={FADE}>
              <h2 className={cn(NIGHT_HEADING, "max-w-[17ch]")}>The AI can reword your work. It can't invent it.</h2>
              <p className="mt-5 max-w-[58ch] text-lg text-slate-300">
                The job asks for GraphQL and the sample resume never mentions it. If Priya has used it, dawn can work it into a line she already wrote.
              </p>
            </div>
            <div className="mt-12 grid gap-8 lg:grid-cols-3 lg:gap-12">
              <div className={cn(FADE, "border-t border-slate-600 pt-4")}>
                <h3 className="font-semibold text-slate-300">Her line</h3>
                <p className="mt-3 text-xl leading-normal">Built the query planner behind the customer-facing analytics API.</p>
              </div>
              <div className={cn(FADE, "border-t border-teal-300 pt-4")}>
                <h3 className="font-semibold text-teal-300">Offered to her</h3>
                <p className="mt-3 text-xl leading-normal">
                  Built the query planner behind the customer-facing <mark className="rounded bg-teal-300 px-1.5 py-px text-slate-900">GraphQL</mark> analytics API.
                </p>
                <p className="mt-3.5 text-base text-slate-300">Same facts, one term added. It goes in only if she accepts it.</p>
              </div>
              <div className={cn(FADE, "border-t border-slate-600 pt-4")}>
                <h3 className="font-semibold text-slate-300">Thrown away</h3>
                <p className="mt-3 text-xl leading-normal text-slate-300">
                  Built a GraphQL API with <s className="text-slate-100 decoration-2">Apollo</s>, serving <s className="text-slate-100 decoration-2">2M queries a day</s>.
                </p>
                <p className="mt-3.5 text-base text-slate-300">A tool and a number she never wrote. dawn removes these before she sees them.</p>
              </div>
            </div>
          </div>
        </section>

        <section id="templates" className={cn(CONTAINER, SECTION)}>
          <SectionIntro title="Twelve templates, seven steps, one clean PDF">
            Fill in each section and watch the page update beside you. Switch template, colour or font at any point without retyping.
          </SectionIntro>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-6 rounded-2xl bg-secondary p-4 dark:bg-card sm:gap-8 sm:p-8 lg:grid-cols-3 lg:gap-9 lg:p-10">
            {SHOWN_TEMPLATES.map((key) => {
              const template = getTemplateDef(key);
              return (
                <li key={key} className="min-w-0">
                  <TemplateThumbnail content={thumbnailContentFor(undefined, template)} layout={layoutForTemplate(DEFAULT_BUILDER_LAYOUT, template)} />
                  <p className="mt-3 text-base font-semibold">{template.name}</p>
                </li>
              );
            })}
          </ul>
        </section>

        <section className={cn(CONTAINER, "grid gap-8 pb-16 sm:pb-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-16 lg:pb-28")}>
          <div className={FADE}>
            <h2 className={HEADING}>Know which resume you sent</h2>
            <p className="mt-4 text-pretty text-muted-foreground">
              Track each job from Saved to Offer. dawn keeps the exact version you sent, even if you edit it later, and reminds you when a follow-up is due.
            </p>
            <p className="mt-3.5 text-pretty text-muted-foreground">Need a cover letter? It starts from the same resume and the same facts.</p>
          </div>
          <table className="w-full self-start border-t border-foreground text-left text-[0.9375rem] sm:text-base">
            <caption className="sr-only">Sample application tracker</caption>
            <thead className="text-sm text-muted-foreground">
              <tr className="border-b">
                <th scope="col" className="w-[40%] py-3 pr-3 font-normal">Job</th>
                <th scope="col" className="w-[22%] py-3 pr-3 font-normal">Stage</th>
                <th scope="col" className="py-3 font-normal">Resume sent</th>
              </tr>
            </thead>
            <tbody>
              {TRACKED_JOBS.map((job) => (
                <tr key={job.title} className="border-b align-top last:border-b-0">
                  <th scope="row" className="py-4 pr-3 font-normal">
                    <span className="block font-semibold">{job.title}</span>
                    <span className="block text-muted-foreground">{job.company}</span>
                  </th>
                  <td className={cn("py-4 pr-3 font-semibold", job.stage === "Interview" && "text-brand")}>{job.stage}</td>
                  <td className="py-4">
                    {job.sent && <span className="block">{job.sent}</span>}
                    <span className="block text-muted-foreground">{job.note}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section id="questions" className="scroll-mt-16 bg-surface-muted lg:scroll-mt-20">
          <div className={cn(CONTAINER, SECTION, "grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-16")}>
            <h2 className={cn(FADE, HEADING)}>Fair questions</h2>
            <div className="border-t border-foreground">
              {QUESTIONS.map((item, index) => (
                <details key={item.question} open={index === 0} className="group border-b">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-5 rounded py-4 text-lg font-semibold leading-snug hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                    {item.question}
                    <Plus className="h-5 w-5 shrink-0 transition-transform group-open:rotate-45" aria-hidden="true" />
                  </summary>
                  <p className="max-w-[62ch] pb-5 text-muted-foreground">{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="relative bg-night text-slate-100">
        <Glow />
        <div className={cn(CONTAINER, "relative pb-10 pt-16 sm:pt-24")}>
          <div className="flex flex-col items-start gap-8 lg:flex-row lg:items-end lg:justify-between">
            <h2 className={cn(NIGHT_HEADING, "max-w-[15ch]")}>Bring the job you want to apply for</h2>
            <Link to="/register" className={PRIMARY_BUTTON}>Build your resume</Link>
          </div>
          <div className="mt-14 flex flex-col gap-5 border-t border-slate-700 pt-7 text-[0.9375rem] sm:mt-20 lg:flex-row lg:items-center lg:justify-between">
            <DawnLogo className="block w-[7.5rem]" />
            <nav aria-label="Footer" className="flex flex-wrap gap-x-7 gap-y-1">
              {NAV_LINKS.map((link) => <a key={link.href} href={link.href} className={cn(NIGHT_LINK, "py-2")}>{link.label}</a>)}
              <Link to="/login" className={cn(NIGHT_LINK, "py-2")}>Sign in</Link>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}
