import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { ChecksTable, jobCheckRow, refreshWhileRunning, resumeCheckRow } from "@/components/checks-table";

const COLLAPSED_COUNT = 10;
export const PAST_CHECKS_ID = "past-checks";

/** Every check, with and without a job. `ready` is false while the page above is still changing height. */
export function PastChecks({ ready }: { ready: boolean }) {
  const { user } = useAuth();
  const { hash } = useLocation();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [showAll, setShowAll] = useState(false);
  const jobChecks = useQuery({ queryKey: ["analyses", user?.id], queryFn: () => api.listAnalyses(), refetchInterval: refreshWhileRunning });
  const resumeChecks = useQuery({ queryKey: ["resume-checks", user?.id], queryFn: api.listResumeChecks, refetchInterval: refreshWhileRunning });
  const lists = [jobChecks, resumeChecks];
  const loading = lists.some((list) => list.isLoading);
  const failed = lists.filter((list) => list.isError);
  const rows = [...(jobChecks.data ?? []).map(jobCheckRow), ...(resumeChecks.data ?? []).map(resumeCheckRow)]
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));

  // Links to past checks, such as Overview's "See all", land here once there is something to show.
  const wanted = hash === `#${PAST_CHECKS_ID}` && ready && !loading;
  useEffect(() => {
    if (!wanted) return;
    // A frame later, because the app moves focus to the page itself on every new page.
    const frame = requestAnimationFrame(() => {
      headingRef.current?.focus({ preventScroll: true });
      headingRef.current?.scrollIntoView({ block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [wanted]);

  return (
    <section aria-labelledby={PAST_CHECKS_ID} className="mt-16">
      <h2 id={PAST_CHECKS_ID} ref={headingRef} tabIndex={-1} className="scroll-mt-24 text-[1.375rem] font-semibold leading-tight focus:outline-none">Past checks</h2>
      {failed.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-3" role="alert">
          <p className="text-danger">{failed.length === lists.length ? "Could not load your past checks." : "Could not load all of your past checks."}</p>
          <Button type="button" variant="outline" size="sm" disabled={failed.some((list) => list.isFetching)} onClick={() => failed.forEach((list) => void list.refetch())}>{failed.some((list) => list.isFetching) ? "Retrying..." : "Retry"}</Button>
        </div>
      )}
      {loading ? <p className="mt-3 text-muted-foreground">Loading your past checks...</p>
        : rows.length ? (
          <div className="mt-1.5">
            <ChecksTable rows={showAll ? rows : rows.slice(0, COLLAPSED_COUNT)} labelledBy={PAST_CHECKS_ID} />
            {rows.length > COLLAPSED_COUNT && <Button type="button" variant="outline" className="mt-5" aria-expanded={showAll} onClick={() => setShowAll((value) => !value)}>{showAll ? "Show fewer" : `Show all ${rows.length}`}</Button>}
          </div>
        ) : failed.length === 0 && <p className="mt-3 text-muted-foreground">No checks yet. Your results will be listed here.</p>}
    </section>
  );
}
