import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { nextSteps } from "@/lib/do-next";
import { usePageTitle } from "@/lib/use-page-title";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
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
    <div className="space-y-14">
      <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl lg:text-[2.5rem]">{greetingFor(new Date())}, {user?.name.split(" ")[0]}</h1>

      {searchParams.get("builder") === "complete" && <div className="border-l-[3px] border-brand bg-secondary p-4" role="status"><p className="font-semibold">Resume saved.</p><p className="mt-1">You can edit it or check it against a job at any time.</p></div>}

      {/* minmax(0,…) stops long names from widening the column past the screen. */}
      <div className={cn("!mt-8 grid grid-cols-[minmax(0,1fr)] gap-10", steps.length > 0 && "lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-16")}>
        {steps.length > 0 && (
          <section aria-labelledby="do-next-heading">
            <h2 id="do-next-heading" className="text-[1.375rem] font-semibold leading-tight">Do next</h2>
            <ul className="mt-3.5 border-t border-foreground">
              {steps.map((step, index) => (
                <li key={step.id} className="flex flex-col gap-3 border-b py-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                  <div className="min-w-0">
                    <h3 className="break-words text-[1.1875rem] font-semibold leading-snug">{step.title}</h3>
                    <p className="mt-1 break-words text-muted-foreground">{step.detail}</p>
                  </div>
                  <Link to={step.to} className={cn(buttonVariants({ variant: index === 0 ? "default" : "outline" }), "shrink-0 self-start text-base sm:self-center")}>{step.action}</Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <DashboardApplications wide={steps.length === 0} />
      </div>

      <DashboardResumes />
      <DashboardChecks />
    </div>
  );
}
