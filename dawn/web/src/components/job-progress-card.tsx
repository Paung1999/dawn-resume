import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { api } from "@/lib/api";
import { cn, formatDate } from "@/lib/utils";
import type { Analysis } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type BreakdownKey = keyof NonNullable<Analysis["scoreBreakdownJson"]>;

export const BREAKDOWN_LABELS: Array<[BreakdownKey, string]> = [
  ["keywordAlignment", "Keyword alignment"],
  ["skillsEvidence", "Skills evidence"],
  ["achievementsClarity", "Achievements and clarity"],
  ["structureReadability", "Structure and readability"],
  ["jobCoverage", "Job coverage"]
];

function checkName(analysis: Analysis) {
  return `${analysis.resume?.name ?? "Resume"}${analysis.resumeVersion ? ` · v${analysis.resumeVersion.versionNumber}` : ""}`;
}

function Change({ value, label }: { value: number; label?: string }) {
  const Icon = value > 0 ? ArrowUpRight : value < 0 ? ArrowDownRight : Minus;
  const text = value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : "no change";
  return (
    <span className={cn("inline-flex items-center gap-1 font-medium", value > 0 ? "text-brand" : value < 0 ? "text-danger" : "text-muted-foreground")}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{text}</span>
      {label && <span className="sr-only"> {label}</span>}
    </span>
  );
}

// Chart geometry in CSS pixels. The score axis is fixed at 0–100 so checks stay comparable.
const HEIGHT = 168;
const PAD = { left: 34, right: 20, top: 22, bottom: 16 };

/** One line: each completed check's overall score, oldest first. */
function ScoreLine({ checks, currentId }: { checks: Analysis[]; currentId: string }) {
  const [hovered, setHovered] = useState<number | null>(null);
  // Draw at the container's real width so labels keep their size on phones instead of shrinking.
  const containerRef = useRef<HTMLDivElement>(null);
  const [WIDTH, setWidth] = useState(560);
  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.round(entry.contentRect.width))));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const plotWidth = WIDTH - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const points = checks.map((check, index) => ({
    check,
    x: PAD.left + (checks.length === 1 ? plotWidth / 2 : (index / (checks.length - 1)) * plotWidth),
    y: PAD.top + (1 - (check.overallScore ?? 0) / 100) * plotHeight
  }));
  const active = hovered === null ? null : points[hovered];

  return (
    <div ref={containerRef} className="relative">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} width={WIDTH} height={HEIGHT} className="block max-w-full" role="img" aria-label={`Overall score for each check: ${checks.map((check) => `${checkName(check)} ${check.overallScore}`).join(", ")}`}>
        {[0, 50, 100].map((tick) => {
          const y = PAD.top + (1 - tick / 100) * plotHeight;
          return (
            <g key={tick}>
              <line x1={PAD.left} x2={WIDTH - PAD.right} y1={y} y2={y} stroke="hsl(var(--border))" strokeWidth={1} />
              <text x={PAD.left - 8} y={y} textAnchor="end" dominantBaseline="middle" fontSize={11} fill="hsl(var(--muted-foreground))">{tick}</text>
            </g>
          );
        })}
        {points.length > 1 && (
          <polyline points={points.map((point) => `${point.x},${point.y}`).join(" ")} fill="none" stroke="hsl(var(--brand))" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        )}
        {active && <line x1={active.x} x2={active.x} y1={PAD.top} y2={HEIGHT - PAD.bottom} stroke="hsl(var(--muted-foreground))" strokeWidth={1} strokeDasharray="3 3" />}
        {points.map((point, index) => {
          const isCurrent = point.check.id === currentId;
          return (
            <g key={point.check.id}>
              <circle cx={point.x} cy={point.y} r={isCurrent ? 6 : 4.5} fill="hsl(var(--brand))" stroke="hsl(var(--card))" strokeWidth={2} />
              {isCurrent && <text x={point.x} y={point.y - 12} textAnchor="middle" fontSize={12} fontWeight={600} fill="hsl(var(--foreground))">{point.check.overallScore}</text>}
              {/* Larger invisible target so the point is easy to hover. */}
              <circle cx={point.x} cy={point.y} r={16} fill="transparent" onMouseEnter={() => setHovered(index)} onMouseLeave={() => setHovered(null)} />
            </g>
          );
        })}
      </svg>
      {active && (
        <div
          // Points near either edge anchor the tooltip on that side so it stays inside the card.
          className={cn(
            "pointer-events-none absolute z-10 -translate-y-full whitespace-nowrap rounded-lg border bg-card px-3 py-2 text-xs shadow-lg",
            active.x / WIDTH < 0.25 ? "translate-x-0" : active.x / WIDTH > 0.75 ? "-translate-x-full" : "-translate-x-1/2"
          )}
          style={{ left: `${(active.x / WIDTH) * 100}%`, top: `calc(${(active.y / HEIGHT) * 100}% - 10px)` }}
        >
          <p className="font-medium text-foreground">{active.check.overallScore} / 100</p>
          <p className="text-muted-foreground">{checkName(active.check)}</p>
          <p className="text-muted-foreground">{formatDate(active.check.createdAt)}</p>
        </div>
      )}
    </div>
  );
}

/** Every check against the same job, across the original resume and its tailored copies. */
export function JobProgressCard({ analysis }: { analysis: Analysis }) {
  const history = useQuery({
    queryKey: ["analyses", "job", analysis.jobDescriptionId],
    queryFn: () => api.listAnalyses({ jobDescriptionId: analysis.jobDescriptionId })
  });
  const checks = (history.data ?? [])
    .filter((check) => check.status === "COMPLETED" && check.overallScore != null)
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
  const currentIndex = checks.findIndex((check) => check.id === analysis.id);
  const previous = currentIndex > 0 ? checks[currentIndex - 1] : undefined;

  if (history.isLoading || history.isError || currentIndex === -1) return null;

  const previousMatched = new Set((previous?.matchedKeywordsJson ?? []).map((term) => term.toLowerCase()));
  const newlyMatched = previous ? (analysis.matchedKeywordsJson ?? []).filter((term) => !previousMatched.has(term.toLowerCase())) : [];
  const stillMissing = analysis.missingKeywordsJson?.length ?? 0;
  const breakdownChanges = previous && analysis.scoreBreakdownJson && previous.scoreBreakdownJson
    ? BREAKDOWN_LABELS
        .map(([key, label]) => ({ label, change: (analysis.scoreBreakdownJson![key] ?? 0) - (previous.scoreBreakdownJson![key] ?? 0) }))
        .filter((item) => item.change !== 0)
    : [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your checks for this job</CardTitle>
        <CardDescription>Overall score for every check against {analysis.jobDescription?.title ?? "this job"}, including tailored copies.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {checks.length < 2 ? (
          <p className="rounded-xl bg-surface-muted p-4 text-sm text-muted-foreground">This is your first check for this job. Tailor a copy, then check it against the job to see what changes.</p>
        ) : (
          <>
            <ScoreLine checks={checks} currentId={analysis.id} />
            {previous && (
              <div className="rounded-xl bg-surface-muted p-4 text-sm">
                <p className="font-medium">Since your previous check <span className="font-normal text-muted-foreground">({checkName(previous)})</span></p>
                <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
                  <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Overall score</dt><dd><Change value={(analysis.overallScore ?? 0) - (previous.overallScore ?? 0)} /></dd></div>
                  {breakdownChanges.map((item) => <div key={item.label} className="flex justify-between gap-3"><dt className="text-muted-foreground">{item.label}</dt><dd><Change value={item.change} /></dd></div>)}
                </dl>
                <p className="mt-3 text-muted-foreground">{newlyMatched.length ? "Newly matched:" : "No newly matched keywords."} {newlyMatched.length > 0 && <span className="inline-flex flex-wrap gap-1.5 align-middle">{newlyMatched.map((term) => <Badge key={term} className="border-brand-border bg-accent text-accent-foreground">{term}</Badge>)}</span>}</p>
                <p className="mt-1 text-muted-foreground">{stillMissing} keyword{stillMissing === 1 ? "" : "s"} still missing.</p>
              </div>
            )}
          </>
        )}
        <ol className="divide-y text-sm" aria-label="Checks for this job, oldest first">
          {checks.map((check) => (
            <li key={check.id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                {check.id === analysis.id
                  ? <p className="truncate font-medium">{checkName(check)} <span className="font-normal text-muted-foreground">· this check</span></p>
                  : <Link to={`/app/analyses/${check.id}`} className="truncate font-medium hover:underline">{checkName(check)}</Link>}
                <p className="text-xs text-muted-foreground">{formatDate(check.createdAt)}</p>
              </div>
              <span className="shrink-0 font-semibold tabular-nums">{check.overallScore}</span>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
