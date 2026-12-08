import type { ApplicationStatus, JobDescription } from "./types";

/** Application stages and follow-up rules. The same as web/src/lib/applications.ts. */
export const STAGES: Array<{ value: ApplicationStatus; label: string }> = [
  { value: "SAVED", label: "Saved" },
  { value: "APPLIED", label: "Applied" },
  { value: "INTERVIEW", label: "Interview" },
  { value: "OFFER", label: "Offer" },
  { value: "REJECTED", label: "Rejected" },
  { value: "WITHDRAWN", label: "Withdrawn" }
];

/** The API needs a job description of at least this many characters. */
export const MIN_JOB_DESCRIPTION_LENGTH = 30;

export const CLOSED_STAGES: ApplicationStatus[] = ["REJECTED", "WITHDRAWN"];

export function stageLabel(status: ApplicationStatus): string {
  return STAGES.find((stage) => stage.value === status)?.label ?? status;
}

/** A date as "2026-11-26" in the device's own time zone. */
export function localDateString(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** A typed date as "2026-11-26", or null when it isn't a real calendar date. */
export function parseDateInput(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const [, year, month, day] = match.map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? value.trim() : null;
}

/** Today's date on the user's device, as "2026-11-26". */
export function localToday(): string {
  return localDateString(new Date());
}

/** The calendar date of a stored date-only value (saved as midnight UTC). */
export function dateOnly(value: string): string {
  return value.slice(0, 10);
}

/** Formats a date-only value without shifting it into another day by time zone. */
export function formatDateOnly(value: string): string {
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

export function needsFollowUp(job: Pick<JobDescription, "followUpAt" | "applicationStatus">, today = localToday()): boolean {
  const state = followUpState(job, today);
  return state === "overdue" || state === "due";
}

export function daysSince(value: string, now = Date.now()): number {
  return Math.max(0, Math.floor((now - new Date(value).getTime()) / 86_400_000));
}

export type ApplicationFilter = "all" | "SAVED" | "APPLIED" | "INTERVIEW" | "OFFER" | "closed" | "followups";

export const FILTERS: Array<{ value: ApplicationFilter; label: string; matches: (job: JobDescription, today: string) => boolean }> = [
  { value: "all", label: "All", matches: () => true },
  { value: "SAVED", label: "Saved", matches: (job) => job.applicationStatus === "SAVED" },
  { value: "APPLIED", label: "Applied", matches: (job) => job.applicationStatus === "APPLIED" },
  { value: "INTERVIEW", label: "Interview", matches: (job) => job.applicationStatus === "INTERVIEW" },
  { value: "OFFER", label: "Offer", matches: (job) => job.applicationStatus === "OFFER" },
  { value: "closed", label: "Closed", matches: (job) => CLOSED_STAGES.includes(job.applicationStatus) },
  { value: "followups", label: "Follow-ups due", matches: (job, today) => needsFollowUp(job, today) }
];

/** The jobs in a filter: follow-ups needing attention first, then the most recently changed. */
export function filterApplications(jobs: JobDescription[], filter: ApplicationFilter, today = localToday()): JobDescription[] {
  const option = FILTERS.find((item) => item.value === filter) ?? FILTERS[0];
  return jobs
    .filter((job) => option.matches(job, today))
    .sort((left, right) =>
      Number(needsFollowUp(right, today)) - Number(needsFollowUp(left, today)) || right.statusChangedAt.localeCompare(left.statusChangedAt)
    );
}

/** The one-line summary under an application's title, like the web Applications list. */
export function applicationSummary(job: JobDescription, now = Date.now()): string {
  const details: string[] = [];
  if (job.appliedAt) details.push(`Applied ${formatDateOnly(job.appliedAt)}`);
  if (job.applicationStatus !== "SAVED") {
    const days = daysSince(job.statusChangedAt, now);
    details.push(`${stageLabel(job.applicationStatus)} for ${days === 0 ? "less than a day" : `${days} day${days === 1 ? "" : "s"}`}`);
  }
  if (job.sentResume) details.push(`Sent ${job.sentResume.name}${job.sentResumeVersion ? ` (v${job.sentResumeVersion.versionNumber})` : ""}`);
  return details.length ? details.join(" · ") : "Not applied yet";
}
