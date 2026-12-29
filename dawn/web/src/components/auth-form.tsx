import { useState, type ReactNode } from "react";
import { PUBLIC_CONTAINER, PublicHeader } from "@/components/public-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Parts shared by the sign-in, sign-up and forgotten password pages. */

export const FIELD = "h-12 border-slate-500 text-base dark:border-input";
export const AUTH_LABEL = "block text-[0.9375rem] font-semibold leading-snug";
export const AUTH_TITLE = "text-[2rem] font-extrabold leading-[1.15] tracking-[-0.035em] sm:text-[2.5rem]";
export const AUTH_LINK = "inline-block rounded py-1 text-sm font-semibold text-brand underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function AuthPageShell({ header, children }: { header: ReactNode; children: ReactNode }) {
  return (
    <div className="public-site flex min-h-screen flex-col bg-secondary text-foreground dark:bg-background">
      <PublicHeader>
        <div className="ml-auto flex items-center gap-4 text-base">{header}</div>
      </PublicHeader>
      <main className={cn(PUBLIC_CONTAINER, "flex flex-1 flex-col justify-center py-10 sm:pb-[4.5rem] sm:pt-14")}>{children}</main>
    </div>
  );
}

export function AuthCard({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-[31rem] rounded-2xl bg-card px-5 py-8 shadow-[0_1px_2px_rgba(15,23,42,0.18),0_18px_40px_-18px_rgba(15,23,42,0.35)] dark:border sm:p-12">{children}</div>;
}

export function PasswordField({ label, value, onChange, autoComplete, hint }: { label: string; value: string; onChange: (value: string) => void; autoComplete: "new-password" | "current-password"; hint?: string }) {
  const [shown, setShown] = useState(false);
  return (
    <div>
      <Label htmlFor="password" className={AUTH_LABEL}>{label}</Label>
      <div className="relative mt-2">
        <Input id="password" className={cn(FIELD, "pr-20")} type={shown ? "text" : "password"} minLength={8} maxLength={128} value={value} onChange={(event) => onChange(event.target.value)} autoComplete={autoComplete} aria-describedby={hint ? "password-hint" : undefined} required />
        <button
          type="button"
          onClick={() => setShown(!shown)}
          aria-label={shown ? "Hide password" : "Show password"}
          aria-controls="password"
          className="absolute inset-y-0 right-0 rounded-r-xl px-4 text-sm font-semibold text-brand hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {shown ? "Hide" : "Show"}
        </button>
      </div>
      {hint && <p id="password-hint" className="mt-2 text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function AuthError({ children }: { children: string }) {
  return children ? <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">{children}</p> : null;
}

export function AuthSubmit({ busy, children }: { busy: boolean; children: string }) {
  return (
    <Button className="h-[3.25rem] w-full rounded-full bg-brand text-brand-foreground shadow-none focus-visible:ring-offset-2 focus-visible:ring-offset-background" disabled={busy}>
      {busy ? "Working..." : children}
    </Button>
  );
}
