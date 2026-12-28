import type { ApplicationStatus, JobDescription } from "@/lib/types";

export const STAGES: Array<{ value: ApplicationStatus; label: string }> = [
  { value: "SAVED", label: "Saved" },
  { value: "APPLIED", label: "Applied" },
  { value: "INTERVIEW", label: "Interview" },
  { value: "OFFER", label: "Offer" },
  { value: "REJECTED", label: "Rejected" },
  { value: "WITHDRAWN", label: "Withdrawn" }
];

export const CLOSED_STAGES: ApplicationStatus[] = ["REJECTED", "WITHDRAWN"];

export function stageLabel(status: ApplicationStatus) {
  return STAGES.find((stage) => stage.value === status)?.label ?? status;
}

/** Today's date on the user's device, as "2026-11-26". */
export function localToday() {
  return new Date().toLocaleDateString("en-CA");
}

/** The calendar date of a stored date-only value (saved as midnight UTC). */
export function dateOnly(value: string) {
  return value.slice(0, 10);
}

/** Formats a date-only value without shifting it into another day by time zone. */
export function formatDateOnly(value: string) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${dateOnly(value)}T00:00:00Z`));
}

export type FollowUpState = "overdue" | "due" | "upcoming" | null;

/** Whether a follow-up needs attention. Closed applications never need one. */
export function followUpState(job: Pick<JobDescription, "followUpAt" | "applicationStatus">, today = localToday()): FollowUpState {
  if (!job.followUpAt || CLOSED_STAGES.includes(job.applicationStatus)) return null;
  const date = dateOnly(job.followUpAt);
  if (date < today) return "overdue";
  if (date === today) return "due";
  return "upcoming";
}

export function needsFollowUp(job: Pick<JobDescription, "followUpAt" | "applicationStatus">, today = localToday()) {
  const state = followUpState(job, today);
  return state === "overdue" || state === "due";
}

export function daysSince(value: string) {
  return Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 86_400_000));
}

/** What to do next about an application, for the list. `urgent` marks a follow-up that is due. */
export function nextStepFor(job: Pick<JobDescription, "followUpAt" | "applicationStatus" | "bestCheck">, today = localToday()): { label: string; urgent: boolean } {
  if (CLOSED_STAGES.includes(job.applicationStatus)) return { label: "Closed", urgent: false };
  const followUp = followUpState(job, today);
  if (followUp === "overdue") return { label: `Follow up, due ${formatDateOnly(job.followUpAt!)}`, urgent: true };
  if (followUp === "due") return { label: "Follow up today", urgent: true };
  if (followUp === "upcoming") return { label: `Follow up ${formatDateOnly(job.followUpAt!)}`, urgent: false };
  if (job.applicationStatus === "OFFER") return { label: "Reply to the offer", urgent: false };
  if (job.applicationStatus !== "SAVED") return { label: "Set a follow-up date", urgent: false };
  if (!job.bestCheck) return { label: "Check your match", urgent: false };
  // Below 60, scoreLabel() says the match needs work.
  return { label: job.bestCheck.score < 60 ? "Improve your match" : "Apply", urgent: false };
}
