import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, FileText, Radar, Sparkles } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { DawnLogo } from "@/components/dawn-logo";
import { SCORE_BAR_FILL_CLASS, SCORE_BAR_TRACK_CLASS, scoreBarColor } from "@/lib/score-bars";
import { usePageTitle } from "@/lib/use-page-title";
import { cn } from "@/lib/utils";

export function LandingPage() {
  usePageTitle();
  // Set by Settings after an account is deleted. The flag is removed from the address straight away
  // so a reload doesn't show the notice again.
  const [accountDeleted] = useState(() => new URLSearchParams(window.location.search).has("account-deleted"));
  useEffect(() => {
    if (accountDeleted) window.history.replaceState(null, "", "/");
  }, [accountDeleted]);
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-[-20rem] h-[42rem] w-[42rem] -translate-x-1/2 rounded-full bg-teal-400/15 blur-3xl" />
        <div className="absolute bottom-[-16rem] right-[-10rem] h-[32rem] w-[32rem] rounded-full bg-cyan-300/10 blur-3xl" />
      </div>
      <div className="relative mx-auto max-w-6xl px-6 py-8 lg:px-10">
        <nav className="flex items-center justify-between">
          <div className="flex items-center">
            <DawnLogo className="block w-28" />
          </div>
          <div className="flex items-center gap-3">
            <Link className="rounded-lg px-2 py-2 text-sm text-slate-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300" to="/login">Sign in</Link>
            <Link to="/register" className={cn(buttonVariants({ size: "sm" }), "bg-white text-slate-950 hover:bg-teal-100 hover:opacity-100 focus-visible:ring-teal-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950")}>
              Get started
            </Link>
          </div>
        </nav>

        {accountDeleted && (
          <p role="status" className="mt-8 rounded-xl border border-teal-300/30 bg-teal-300/10 px-4 py-3 text-sm text-teal-100">
            Your dawn account and everything in it have been deleted.
          </p>
        )}

        <section className="grid gap-16 pb-24 pt-28 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:pt-36">
          <div>
            <p className="mb-5 text-sm font-semibold uppercase tracking-[0.22em] text-teal-300">Resume intelligence for the next chapter</p>
            <h1 className="max-w-3xl text-5xl font-semibold leading-[1.02] tracking-tight sm:text-7xl">
              Make your resume easier to find, read, and remember.
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-slate-300">
              Build a focused resume, compare it with a real job description, and get AI-powered recommendations that keep your experience truthful.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link to="/register" className={cn(buttonVariants({ size: "lg" }), "bg-teal-300 text-slate-950 hover:bg-teal-200 hover:opacity-100 focus-visible:ring-teal-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950")}>
                Build your resume
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link to="/login" className={cn(buttonVariants({ size: "lg", variant: "outline" }), "border-slate-700 bg-transparent text-white hover:bg-white/10 hover:text-white focus-visible:ring-teal-300")}>
                I already have an account
              </Link>
            </div>
            <div className="mt-9 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-400">
              {["ATS-aware structure", "Explainable scoring", "Truth-first suggestions"].map((item) => (
                <span key={item} className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-teal-300" />
                  {item}
                </span>
              ))}
            </div>
          </div>

          <div className="relative rounded-[2rem] border border-white/10 bg-white/[0.07] p-4 shadow-2xl shadow-teal-950/30 backdrop-blur">
            <div className="rounded-[1.5rem] bg-white p-5 text-slate-950">
              <div className="flex items-center justify-between border-b pb-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Dawn analysis</p>
                  <p className="mt-1 text-xl font-semibold">Product engineer — version 04</p>
                </div>
                <div className="flex h-16 w-16 items-center justify-center rounded-full border-[6px] border-teal-400 text-xl font-semibold">84</div>
              </div>
              <div className="grid gap-3 py-5 sm:grid-cols-2">
                {[
                  ["Keyword alignment", "91"],
                  ["Skills evidence", "86"],
                  ["Readability", "78"],
                  ["Job coverage", "82"]
                ].map(([label, score]) => (
                  <div key={label} className="rounded-2xl bg-slate-50 p-4">
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">{label}</span>
                      <span className="font-semibold">{score}</span>
                    </div>
                    <div className={cn("mt-3", SCORE_BAR_TRACK_CLASS, "bg-slate-200")}>
                      <div className={`${SCORE_BAR_FILL_CLASS} ${scoreBarColor(Number(score))}`} style={{ width: score + "%" }} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="rounded-2xl bg-slate-950 p-4 text-white">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Radar className="h-4 w-4 text-teal-300" />
                  Top recommendation
                </div>
                <p className="mt-2 text-sm leading-6 text-slate-300">Add one measurable outcome to your most recent project so the impact is immediately visible.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="grid gap-4 border-t border-white/10 py-16 sm:grid-cols-3">
          {[
            [FileText, "Build once, tailor thoughtfully", "Keep structured resume versions for the roles you actually want."],
            [Radar, "See what the job is asking for", "Compare your resume with a job description and surface the gaps."],
            [Sparkles, "Get useful AI guidance", "Receive explainable suggestions without inventing experience."]
          ].map(([Icon, title, description]) => {
            const FeatureIcon = Icon as typeof Sparkles;
            return (
              <div key={title as string} className="rounded-3xl border border-white/10 bg-white/[0.04] p-6">
                <FeatureIcon className="h-5 w-5 text-teal-300" />
                <h2 className="mt-5 text-lg font-semibold">{title as string}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-400">{description as string}</p>
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
}
