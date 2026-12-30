import { useState, type ReactNode } from "react";
import { PUBLIC_CONTAINER, PublicHeader } from "@/components/public-header";
import { MAIN_ID, SkipLink } from "@/components/skip-link";
import { describeField } from "@/components/form-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Parts shared by the sign-in, sign-up and forgotten password pages. */

export const FIELD = "h-12 border-slate-500 text-base dark:border-input";
/** The id of the form's error message. */
export const AUTH_ERROR_ID = "auth-error";
export const AUTH_LABEL = "block text-[0.9375rem] font-semibold leading-snug";
export const AUTH_TITLE = "text-[2rem] font-extrabold leading-[1.15] tracking-[-0.035em] sm:text-[2.5rem]";
export const AUTH_LINK = "inline-block rounded py-1 text-sm font-semibold text-brand underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function AuthPageShell({ header, children }: { header: ReactNode; children: ReactNode }) {
  return (
    <div className="public-site flex min-h-screen flex-col bg-secondary text-foreground dark:bg-background">
      <SkipLink />
      <PublicHeader>
        <div className="ml-auto flex items-center gap-4 text-base">{header}</div>
      </PublicHeader>
      <main id={MAIN_ID} tabIndex={-1} className={cn(PUBLIC_CONTAINER, "flex flex-1 scroll-mt-24 flex-col justify-center focus:outline-none py-10 sm:pb-[4.5rem] sm:pt-14")}>{children}</main>
    </div>
  );
}

export function AuthCard({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-[31rem] rounded-2xl bg-card px-5 py-8 shadow-[0_1px_2px_rgba(15,23,42,0.18),0_18px_40px_-18px_rgba(15,23,42,0.35)] dark:border sm:p-12">{children}</div>;
}

export function PasswordField({ label, value, onChange, autoComplete, hint, invalid }: { label: string; value: string; onChange: (value: string) => void; autoComplete: "new-password" | "current-password"; hint?: string; /** The form's error is about this field. */ invalid?: boolean }) {
  const [shown, setShown] = useState(false);
  return (
    <div>
      <Label htmlFor="password" className={AUTH_LABEL}>{label}</Label>
      <div className="relative mt-2">
        <Input id="password" className={cn(FIELD, "pr-20")} type={shown ? "text" : "password"} minLength={8} maxLength={128} value={value} onChange={(event) => onChange(event.target.value)} autoComplete={autoComplete} {...describeField({ error: invalid && AUTH_ERROR_ID, hint: hint && "password-hint" })} required />
        <button
          type="button"
          onClick={() => setShown(!shown)}
          aria-label={shown ? "Hide password" : "Show password"}
          aria-controls="password"
          className="absolute inset-y-0 right-0 rounded-r-control px-4 text-sm font-semibold text-brand hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {shown ? "Hide" : "Show"}
        </button>
      </div>
      {hint && <p id="password-hint" className="mt-2 text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function AuthSubmit({ busy, children }: { busy: boolean; children: string }) {
  return (
    <Button className="h-[3.25rem] w-full bg-brand text-brand-foreground shadow-none" disabled={busy}>
      {busy ? "Working..." : children}
    </Button>
  );
}
