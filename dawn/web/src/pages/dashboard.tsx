import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { localToday, needsFollowUp } from "@/lib/applications";
import { nextSteps, usualNextStep } from "@/lib/do-next";
import { capitalize, inWords } from "@/lib/number-words";
import type { JobDescription } from "@/lib/types";
import { usePageTitle } from "@/lib/use-page-title";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Dee } from "@/components/dee";
import { PAGE_TITLE, SECTION_TITLE } from "@/components/page-layout";
import { DashboardApplications } from "@/components/dashboard-applications";
import { DashboardChecks } from "@/components/dashboard-checks";
import { DashboardResumes } from "@/components/dashboard-resumes";

function greetingFor(date: Date) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 18) return "Good afternoon";
  return "Good evening";
}

/** How many follow-ups are waiting, or nothing when none are. */
function followUpsDue(jobs: JobDescription[]) {
  const count = jobs.filter((job) => needsFollowUp(job, localToday())).length;
  return count > 0 && `${capitalize(inWords(count))} ${count === 1 ? "follow-up is" : "follow-ups are"} due.`;
}

export function DashboardPage() {
  usePageTitle("Overview");
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const jobs = useQuery({ queryKey: ["jobs"], queryFn: api.listJobs });
  const analyses = useQuery({ queryKey: ["analyses", user?.id], queryFn: () => api.listAnalyses() });
  const builderResumes = useQuery({ queryKey: ["builder-resumes"], queryFn: api.listBuilderResumes });
  const uploads = useQuery({ queryKey: ["resumes"], queryFn: api.listResumes });
  // Wait for every list, so suggestions don't appear one by one and shift the page.
  const loading = [jobs, analyses, builderResumes, uploads].some((list) => list.isLoading);
  const steps = loading ? [] : nextSteps(jobs.data ?? [], analyses.data ?? []);
  // Only with every list there, because a missing one would look like having no jobs or resumes.
  if (!steps.length && jobs.data && analyses.data && builderResumes.data && uploads.data) {
    steps.push(usualNextStep(jobs.data, analyses.data, builderResumes.data.length + uploads.data.length > 0));
  }
  // Without a suggestion, because a list could not be loaded, the applications get the whole row.
  const wide = !loading && steps.length === 0;
  const due = followUpsDue(jobs.data ?? []);

  return (
    <div className="space-y-14">
      {/* minmax(0,…) stops long names from widening the column past the screen. */}
      <div className={cn("grid grid-cols-[minmax(0,1fr)] gap-x-16", wide ? "sm:grid-cols-[minmax(0,1fr)_auto]" : "lg:grid-cols-[minmax(0,1fr)_21.25rem]")}>
        <div className={wide ? "pb-8 sm:self-center" : "pb-10 lg:pb-0 lg:pt-16"}>
          <h1 className={PAGE_TITLE}>{greetingFor(new Date())}, {user?.name.split(" ")[0]}</h1>
          {due && <p className="mt-2 text-lg text-muted-foreground">{due}</p>}

          {searchParams.get("builder") === "complete" && <div className="mt-6 border-l-[3px] border-brand bg-secondary p-4" role="status"><p className="font-semibold">Resume saved.</p><p className="mt-1">You can edit it or check it against a job at any time.</p></div>}

          {steps.length > 0 && (
            <section aria-labelledby="do-next-heading" className="mt-10 lg:mt-[4.25rem]">
              <h2 id="do-next-heading" className={SECTION_TITLE}>Do next</h2>
              <ul className="mt-3.5 border-t border-foreground">
                {steps.map((step, index) => (
                  <li key={step.id} className="flex flex-col gap-3 border-b py-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                    <div className="min-w-0">
                      <h3 className="break-words text-lg font-semibold leading-snug">{step.title}</h3>
                      <p className="mt-1 break-words text-muted-foreground">{step.detail}</p>
                    </div>
                    <Link to={step.to} className={cn(buttonVariants({ variant: index === 0 ? "default" : "outline" }), "shrink-0 self-start text-base sm:self-center")}>{step.action}</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        {/* Dee stands on the applications panel. */}
        {wide ? (
          <>
            <Dee pose="hello" className="ml-auto mr-6 w-36 self-end sm:mr-12 sm:w-[12.6875rem]" />
            <div className="sm:col-span-2"><DashboardApplications wide /></div>
          </>
        ) : (
          <div>
            <Dee pose="hello" className="ml-auto mr-6 w-36 lg:ml-[3.75rem] lg:mr-0 lg:w-[12.6875rem]" />
            <DashboardApplications />
          </div>
        )}
      </div>

      <DashboardResumes />
      <DashboardChecks />
    </div>
  );
}
