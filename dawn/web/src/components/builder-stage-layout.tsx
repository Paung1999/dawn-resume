import { type ReactNode } from "react";
import { CheckCircle2, Lightbulb } from "lucide-react";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";

export function Field({ label, id, children, hint, error, valid, required }: { label: string; id: string; children: ReactNode; hint?: string; error?: string; valid?: boolean; required?: boolean }) {
  return <div className="space-y-2"><div className="flex items-center justify-between gap-2"><Label htmlFor={id}>{label}{required && <span className="ml-1 text-danger" aria-hidden="true">*</span>}</Label>{valid && <CheckCircle2 className="h-4 w-4 text-brand" aria-label="Valid" />}</div>{children}{error && <p className="text-xs text-danger" role="alert">{error}</p>}{hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}</div>;
}

export function StageIntro({ eyebrow, title, description, tip, errors, wide = false, children }: { eyebrow: string; title: string; description: string; tip?: string; errors?: string[]; wide?: boolean; children: ReactNode }) {
  return <div className={cn("w-full", wide ? "max-w-none" : "mx-auto max-w-4xl")}><p className="eyebrow">{eyebrow}</p><h1 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1><p className="mt-3 max-w-3xl text-base leading-7 text-muted-foreground">{description}</p>{tip && <div className="mt-6 flex max-w-3xl items-start gap-3 rounded-2xl border border-brand-border bg-accent p-4 text-sm leading-6 text-accent-foreground"><Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-brand" /><p>{tip}</p></div>}{errors && errors.length > 0 && <div className="mt-5 max-w-3xl rounded-2xl border border-danger-border bg-danger-soft p-4 text-sm text-danger" role="alert"><p className="font-medium">A few details need your attention</p><ul className="mt-2 list-disc space-y-1 pl-5">{Array.from(new Set(errors)).map((error) => <li key={error}>{error}</li>)}</ul></div>}<div className="mt-8">{children}</div></div>;
}
