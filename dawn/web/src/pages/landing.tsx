import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, FileText, Radar, Sparkles } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { DawnLogo } from "@/components/dawn-logo";
import { SCORE_BAR_FILL_CLASS, SCORE_BAR_TRACK_CLASS, scoreBarColor } from "@/lib/score-bars";
import { usePageTitle } from "@/lib/use-page-title";
import { cn } from "@/lib/utils";

// `landing-fade` (styles.css) fades a block in as it scrolls up from the bottom and out as it passes under the
// sticky nav. It only runs on the stacked (below lg) layout, in browsers with scroll-driven animations.
const FADE = "landing-fade";

export function LandingPage() {
  usePageTitle();
  // Set by Settings after an account is deleted. The flag is removed from the address straight away
  // so a reload doesn't show the notice again.
  const [accountDeleted] = useState(() => new URLSearchParams(window.location.search).has("account-deleted"));
  useEffect(() => {
    if (accountDeleted) window.history.replaceState(null, "", "/");
  }, [accountDeleted]);
  return (
    <div className="relative min-h-screen bg-slate-950 text-white">
      {/* Spans the whole page (the wrapper is relative), so the glow doesn't stop after one screen. */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute left-1/2 top-[-20rem] h-[42rem] w-[42rem] -translate-x-1/2 rounded-full bg-teal-400/15 blur-3xl" />
        <div className="absolute bottom-[-16rem] right-[-10rem] h-[32rem] w-[32rem] rounded-full bg-cyan-300/10 blur-3xl" />
      </div>

      <header className="sticky top-0 z-20 border-b border-white/[0.06] bg-slate-950/80 backdrop-blur-md">
        <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-6 lg:h-20 lg:px-10">
          <div className="flex items-center">
            <DawnLogo className="block w-24 sm:w-28" />
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link className="rounded-lg px-2 py-2 text-sm text-slate-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300" to="/login">Sign in</Link>
            <Link to="/register" className={cn(buttonVariants({ size: "sm" }), "bg-white text-slate-950 hover:bg-teal-100 hover:opacity-100 focus-visible:ring-teal-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950")}>
              Get started
            </Link>
          </div>
        </nav>
      </header>

      <div className="relative mx-auto max-w-6xl px-5 pb-8 sm:px-6 lg:px-10">
        {accountDeleted && (
          <p role="status" className="mt-6 rounded-xl border border-teal-300/30 bg-teal-300/10 px-4 py-3 text-sm text-teal-100 sm:mt-8">
            Your dawn account and everything in it have been deleted.
          </p>
        )}

        <section className="grid gap-10 pb-12 pt-10 sm:pb-20 sm:pt-24 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-16 lg:pb-24 lg:pt-32">
          <div>
            <div className={FADE}>
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.22em] text-teal-300 sm:mb-5 sm:text-sm">Resume intelligence for the next chapter</p>
              <h1 className="max-w-3xl text-4xl font-semibold leading-[1.05] tracking-tight sm:text-7xl sm:leading-[1.02]">
                Make your resume easier to find, read, and remember.
              </h1>
            </div>
            <p className={cn(FADE, "mt-5 max-w-xl text-base leading-7 text-slate-300 sm:mt-7 sm:text-lg sm:leading-8")}>
              Build a focused resume, compare it with a real job description, and get AI-powered recommendations that keep your experience truthful.
            </p>
            <div className={cn(FADE, "mt-7 grid gap-2.5 sm:mt-9 sm:flex sm:flex-wrap sm:gap-3")}>
              <Link to="/register" className={cn(buttonVariants({ size: "lg" }), "bg-teal-300 text-slate-950 hover:bg-teal-200 hover:opacity-100 focus-visible:ring-teal-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950")}>
                Build your resume
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link to="/login" className={cn(buttonVariants({ size: "lg", variant: "outline" }), "border-slate-700 bg-transparent text-white shadow-none hover:bg-white/10 hover:text-white focus-visible:ring-teal-300")}>
                I already have an account
              </Link>
            </div>
            <div className={cn(FADE, "mt-6 flex flex-wrap gap-2 text-[13px] text-slate-300 sm:mt-9 sm:gap-x-6 sm:gap-y-3 sm:text-sm sm:text-slate-400")}>
              {["ATS-aware structure", "Explainable scoring", "Truth-first suggestions"].map((item) => (
                <span key={item} className="flex items-center gap-1.5 rounded-full border border-slate-800 px-2.5 py-1 sm:gap-2 sm:border-0 sm:p-0">
                  <Check className="h-3.5 w-3.5 text-teal-300 sm:h-4 sm:w-4" aria-hidden="true" />
                  {item}
                </span>
              ))}
            </div>
          </div>

          <div className={cn(FADE, "relative rounded-[1.75rem] border border-white/10 bg-white/[0.07] p-2 shadow-2xl shadow-teal-950/30 backdrop-blur sm:rounded-[2rem] sm:p-4")}>
            <div className="rounded-[1.25rem] bg-white p-4 text-slate-950 sm:rounded-[1.5rem] sm:p-5">
              <div className="flex items-center justify-between gap-3 border-b pb-4 sm:pb-5">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400 sm:text-xs">Dawn analysis</p>
                  <p className="mt-1 text-lg font-semibold leading-snug sm:text-xl">Product engineer — version 04</p>
                </div>
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[5px] border-teal-400 text-base font-semibold sm:h-16 sm:w-16 sm:border-[6px] sm:text-xl">84</div>
              </div>
              <div className="grid grid-cols-2 gap-2 py-4 sm:gap-3 sm:py-5">
                {[
                  ["Keyword alignment", "91"],
                  ["Skills evidence", "86"],
                  ["Readability", "78"],
                  ["Job coverage", "82"]
                ].map(([label, score]) => (
                  <div key={label} className="flex flex-col justify-between rounded-xl bg-slate-50 p-3 sm:rounded-2xl sm:p-4">
                    <div className="flex items-start justify-between gap-2 text-xs sm:text-sm">
                      <span className="min-w-0 leading-snug text-slate-500">{label}</span>
                      <span className="font-semibold">{score}</span>
                    </div>
                    <div className={cn("mt-2 sm:mt-3", SCORE_BAR_TRACK_CLASS, "bg-slate-200")}>
                      <div className={`${SCORE_BAR_FILL_CLASS} ${scoreBarColor(Number(score))}`} style={{ width: score + "%" }} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="rounded-xl bg-slate-950 p-3.5 text-white sm:rounded-2xl sm:p-4">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Radar className="h-4 w-4 text-teal-300" aria-hidden="true" />
                  Top recommendation
                </div>
                <p className="mt-1.5 text-[13px] leading-5 text-slate-300 sm:mt-2 sm:text-sm sm:leading-6">Add one measurable outcome to your most recent project so the impact is immediately visible.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Phones: one panel of icon-left rows. From sm: the three separate cards. */}
        <section className="border-t border-white/10 py-10 sm:py-16">
          <div className="divide-y divide-white/[0.08] rounded-[1.25rem] border border-white/10 bg-white/[0.04] sm:grid sm:grid-cols-3 sm:gap-4 sm:divide-y-0 sm:rounded-none sm:border-0 sm:bg-transparent">
            {[
              [FileText, "Build once, tailor thoughtfully", "Keep structured resume versions for the roles you actually want."],
              [Radar, "See what the job is asking for", "Compare your resume with a job description and surface the gaps."],
              [Sparkles, "Get useful AI guidance", "Receive explainable suggestions without inventing experience."]
            ].map(([Icon, title, description]) => {
              const FeatureIcon = Icon as typeof Sparkles;
              return (
                <div key={title as string} className={cn(FADE, "flex gap-4 p-4 sm:block sm:rounded-3xl sm:border sm:border-white/10 sm:bg-white/[0.04] sm:p-6")}>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[0.625rem] bg-teal-300/10 sm:h-auto sm:w-auto sm:justify-start sm:rounded-none sm:bg-transparent">
                    <FeatureIcon className="h-[18px] w-[18px] text-teal-300 sm:h-5 sm:w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-[15px] font-semibold sm:mt-5 sm:text-lg">{title as string}</h2>
                    <p className="mt-1 text-[13px] leading-5 text-slate-400 sm:mt-2 sm:text-sm sm:leading-6">{description as string}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
