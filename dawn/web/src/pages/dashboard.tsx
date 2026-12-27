import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { nextSteps } from "@/lib/do-next";
import { usePageTitle } from "@/lib/use-page-title";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DashboardApplications } from "@/components/dashboard-applications";
import { DashboardChecks } from "@/components/dashboard-checks";
import { DashboardResumes } from "@/components/dashboard-resumes";

function greetingFor(date: Date) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 18) return "Good afternoon";
  return "Good evening";
}

export function DashboardPage() {
  usePageTitle("Overview");
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const jobs = useQuery({ queryKey: ["jobs"], queryFn: api.listJobs });
  const analyses = useQuery({ queryKey: ["analyses", user?.id], queryFn: () => api.listAnalyses() });
  // Wait for both lists, so suggestions don't appear one by one and shift the page.
  const steps = jobs.isLoading || analyses.isLoading ? [] : nextSteps(jobs.data ?? [], analyses.data ?? []);

  return (
    <div className="space-y-6">
      <h1 className="pb-2 text-3xl font-semibold tracking-tight sm:text-4xl">{greetingFor(new Date())}, {user?.name.split(" ")[0]}</h1>

      {searchParams.get("builder") === "complete" && <div className="rounded-2xl border border-brand-border bg-accent p-4 text-sm text-accent-foreground" role="status"><p className="font-semibold">Resume saved.</p><p className="mt-1">You can edit it or check it against a job at any time.</p></div>}

      {/* minmax(0,…) stops long names from widening the column past the screen. */}
      <div className={cn("grid grid-cols-[minmax(0,1fr)] gap-6", steps.length > 0 && "lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start")}>
        {steps.length > 0 && (
          <Card className="p-6">
            <h2 className="text-xl font-semibold">Do next</h2>
            <ul className="mt-2 divide-y">
              {steps.map((step, index) => (
                <li key={step.id} className="flex flex-col gap-3 py-4 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                  <div className="min-w-0">
                    <h3 className="break-words text-lg font-semibold leading-snug">{step.title}</h3>
                    <p className="mt-1 break-words text-muted-foreground">{step.detail}</p>
                  </div>
                  <Link to={step.to} className={cn(buttonVariants({ variant: index === 0 ? "default" : "outline" }), "h-11 shrink-0 self-start font-semibold sm:self-center")}>{step.action}</Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
        <DashboardApplications wide={steps.length === 0} />
      </div>

      <DashboardResumes />
      <DashboardChecks />
    </div>
  );
}
