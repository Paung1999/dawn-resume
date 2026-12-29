import { Link } from "react-router-dom";
import { OutOf100 } from "@/components/out-of";
import type { Analysis, ResumeCheck } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";

const STATUS_LABEL: Record<Exclude<Analysis["status"], "COMPLETED">, string> = {
  QUEUED: "Waiting",
  PROCESSING: "Checking",
  FAILED: "Failed",
  CANCELLED: "Cancelled"
};

/** Keeps a list of checks up to date while any of them is still running. */
export function refreshWhileRunning(query: { state: { data?: Array<{ status: Analysis["status"] }> } }) {
  return query.state.data?.some((check) => check.status === "QUEUED" || check.status === "PROCESSING") ? 2000 : false;
}

export type CheckRow = {
  id: string;
  to: string;
  title: string;
  subtitle?: string | null;
  resume: string;
  createdAt: string;
  status: Analysis["status"];
  score?: number | null;
};

function resumeLabel({ resume, resumeVersion }: Pick<Analysis, "resume"> & { resumeVersion?: { versionNumber: number } | null }) {
  const name = resume?.name ?? "Deleted resume";
  // Uploads never change, so only resumes made in dawn have versions worth telling apart.
  return resume?.sourceType === "BUILDER" && resumeVersion ? `${name}, version ${resumeVersion.versionNumber}` : name;
}

/** A check of a resume against a job. */
export function jobCheckRow(analysis: Analysis): CheckRow {
  return {
    id: analysis.id,
    to: `/app/analyses/${analysis.id}`,
    title: analysis.jobDescription?.title ?? "Deleted job",
    subtitle: analysis.jobDescription?.company,
    resume: resumeLabel(analysis),
    createdAt: analysis.createdAt,
    status: analysis.status,
    score: analysis.overallScore
  };
}

/** A check of a resume on its own. */
export function resumeCheckRow(check: ResumeCheck): CheckRow {
  return {
    id: check.id,
    to: `/app/checker/${check.id}`,
    title: "Resume only",
    subtitle: "No job",
    resume: resumeLabel(check),
    createdAt: check.createdAt,
    status: check.status,
    score: check.overallScore
  };
}

export function ChecksTable({ rows, labelledBy }: { rows: CheckRow[]; labelledBy: string }) {
  return (
    <table aria-labelledby={labelledBy} className="w-full table-fixed text-left">
      <thead className="text-[0.9375rem] text-muted-foreground">
        <tr className="border-b border-foreground align-bottom">
          <th scope="col" className="w-[42%] py-2.5 pr-4 font-medium">Job</th>
          <th scope="col" className="py-2.5 pr-4 font-medium">Resume</th>
          <th scope="col" className="hidden w-36 py-2.5 pr-4 font-medium sm:table-cell">Checked</th>
          <th scope="col" className="w-20 py-2.5 text-right font-medium sm:w-24">Score<OutOf100 className="block sm:ml-1 sm:inline" /></th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id} className="border-b align-top">
            <th scope="row" className="break-words py-3.5 pr-4 font-normal">
              <Link to={row.to} className="-my-2.5 inline-block max-w-full rounded py-2.5 font-semibold underline underline-offset-4 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{row.title}</Link>
              {row.subtitle && <span className="block text-muted-foreground">{row.subtitle}</span>}
            </th>
            <td className="break-words py-3.5 pr-4">{row.resume}</td>
            <td className="hidden py-3.5 pr-4 sm:table-cell">{formatDate(row.createdAt)}</td>
            <td className="py-3.5 text-right">
              {row.status === "COMPLETED"
                ? <span className="text-xl font-semibold tabular-nums">{row.score ?? "—"}</span>
                : <span className={cn("text-sm", row.status === "FAILED" ? "text-danger" : "text-muted-foreground")}>{STATUS_LABEL[row.status]}</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
