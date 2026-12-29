import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api, ApiError } from "@/lib/api";
import { usePageTitle } from "@/lib/use-page-title";
import { cn } from "@/lib/utils";
import { AUTH_ERROR_ID, AUTH_LABEL, AUTH_LINK, AUTH_TITLE, AuthCard, AuthPageShell, AuthSubmit, FIELD, PasswordField } from "@/components/auth-form";
import { describeField, FormError } from "@/components/form-error";
import { NIGHT_FOCUS } from "@/components/public-header";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function Shell({ children }: { children: ReactNode }) {
  // Keeps the page the person was on their way to when they turn back to signing in.
  const from = (useLocation().state as { from?: string } | null)?.from;
  const signIn = <Link to="/login" state={{ from }} className={cn(buttonVariants({ size: "sm" }), "whitespace-nowrap border border-slate-400 bg-transparent px-4 font-semibold text-white shadow-none hover:bg-white/10 hover:opacity-100", NIGHT_FOCUS)}>Sign in</Link>;
  return <AuthPageShell header={signIn}><AuthCard>{children}</AuthCard></AuthPageShell>;
}

/** Replaces the form with a message, and moves focus to it so screen readers hear it. */
function Message({ title, children }: { title: string; children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return <><h1 ref={ref} tabIndex={-1} className={cn(AUTH_TITLE, "focus:outline-none")}>{title}</h1>{children}</>;
}

/** The server turned down what was typed. Each of these forms has one field, so that field is the problem. */
const isInvalid = (error: unknown) => error instanceof ApiError && error.code === "VALIDATION_ERROR";
const errorText = (error: unknown, invalid: string) => error ? (isInvalid(error) ? invalid : error instanceof ApiError ? error.message : "Something went wrong. Try again.") : "";

export function ForgotPasswordPage() {
  usePageTitle("Reset your password");
  const location = useLocation();
  const [email, setEmail] = useState((location.state as { email?: string } | null)?.email ?? "");
  const request = useMutation({ mutationFn: () => api.requestPasswordReset(email.trim()) });
  const submit = (event: FormEvent) => { event.preventDefault(); request.mutate(); };

  if (request.isSuccess) {
    return (
      <Shell>
        <Message title="Check your email">
          <p className="mt-3 text-muted-foreground">If <strong className="break-words font-semibold text-foreground">{email.trim()}</strong> has a dawn account, a link to reset the password is on its way. The link expires in 30 minutes.</p>
          <p className="mt-3 text-muted-foreground">Nothing after a few minutes? Look in your spam folder, or check the address.</p>
          <button type="button" className={cn(AUTH_LINK, "mt-5")} onClick={() => request.reset()}>Try again</button>
        </Message>
      </Shell>
    );
  }

  return (
    <Shell>
      <h1 className={AUTH_TITLE}>Reset your password</h1>
      <p className="mt-2 text-muted-foreground">Enter your email and dawn will send you a link to choose a new one.</p>
      <form className="mt-8 space-y-6" onSubmit={submit}>
        <div className="space-y-2.5">
          <Label htmlFor="email" className={AUTH_LABEL}>Email</Label>
          <Input id="email" className={FIELD} type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" {...describeField({ error: isInvalid(request.error) && AUTH_ERROR_ID })} required />
        </div>
        <FormError id={AUTH_ERROR_ID} className="text-sm">{errorText(request.error, "Enter a valid email address, such as you@example.com.")}</FormError>
        <AuthSubmit busy={request.isPending}>Send the link</AuthSubmit>
      </form>
    </Shell>
  );
}

export function ResetPasswordPage() {
  usePageTitle("Choose a new password");
  const navigate = useNavigate();
  // The token comes after the "#" in the emailed link, which browsers never send to a server.
  const token = new URLSearchParams(useLocation().hash.slice(1)).get("token") ?? "";
  const [password, setPassword] = useState("");
  const reset = useMutation({
    mutationFn: () => api.resetPassword({ token, newPassword: password }),
    onSuccess: () => navigate("/login", { replace: true, state: { notice: "Your password is changed. Sign in with the new one." } })
  });
  const submit = (event: FormEvent) => { event.preventDefault(); reset.mutate(); };

  if (!token || (reset.error instanceof ApiError && reset.error.code === "INVALID_RESET_LINK")) {
    return (
      <Shell>
        <Message title="This link doesn't work">
          <p className="mt-3 text-muted-foreground">It may have expired, been used already, or been copied without its last part.</p>
          <Link to="/forgot-password" className={cn(AUTH_LINK, "mt-5")}>Get a new link</Link>
        </Message>
      </Shell>
    );
  }

  return (
    <Shell>
      <h1 className={AUTH_TITLE}>Choose a new password</h1>
      <p className="mt-2 text-muted-foreground">You'll be signed out on all your devices.</p>
      <form className="mt-8 space-y-6" onSubmit={submit}>
        <PasswordField label="New password" value={password} onChange={setPassword} autoComplete="new-password" hint="Use at least 8 characters." invalid={isInvalid(reset.error)} />
        <FormError id={AUTH_ERROR_ID} className="text-sm">{errorText(reset.error, "Enter a password of at least 8 characters.")}</FormError>
        <AuthSubmit busy={reset.isPending}>Save new password</AuthSubmit>
      </form>
    </Shell>
  );
}
