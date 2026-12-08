import { followUpState, formatDateOnly } from "@/lib/applications";
import type { JobDescription } from "@/lib/types";
import { Badge } from "./ui";

export function FollowUpBadge({ job }: { job: Pick<JobDescription, "followUpAt" | "applicationStatus"> }) {
  const state = followUpState(job);
  if (!state || !job.followUpAt) return null;
  const date = formatDateOnly(job.followUpAt);
  if (state === "overdue") return <Badge tone="danger" icon="bell" label={`Follow-up overdue · ${date}`} />;
  if (state === "due") return <Badge tone="warning" icon="bell" label="Follow up today" />;
  return <Badge label={`Follow up ${date}`} />;
}
