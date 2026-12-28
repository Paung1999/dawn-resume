import { useEffect, useState, type ReactNode } from "react";
import { usePageTitle } from "@/lib/use-page-title";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { ApiError } from "@/lib/api";
import { AUTH_LABEL, AUTH_LINK, AUTH_TITLE, AuthCard, AuthError, AuthPageShell, AuthSubmit, FIELD, PasswordField } from "@/components/auth-form";
import { NIGHT_FOCUS } from "@/components/public-header";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

function PaperSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-7">
      <p className="border-b border-slate-900 pb-1.5 font-bold text-slate-900">{title}</p>
      <p className="mt-2.5">{children}</p>
    </div>
  );
}

/** A resume page that fills in with the name and email as they are typed. Paper is never themed, so it stays white. */
function AccountPaper({ name, email }: { name: string; email: string }) {
  return (
    <aside aria-label="What you can do with dawn" className="hidden rounded-lg bg-white p-12 leading-relaxed text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.18),0_18px_40px_-18px_rgba(15,23,42,0.35)] lg:block">
      <p className={cn("break-words text-[2rem] font-bold leading-tight tracking-tight", name.trim() ? "text-slate-900" : "text-slate-500")}>{name.trim() || "Your name"}</p>
      <p className="mt-1.5 break-words text-slate-600">{email.trim() || "you@example.com"}</p>
      <PaperSection title="Experience">Upload the resume you have, or write a new one in seven steps.</PaperSection>
      <PaperSection title="Skills">
        Paste a job description and <mark className="box-decoration-clone rounded-[3px] bg-teal-300 px-[3px] py-0.5 text-slate-900">see which of yours match</mark>, which are missing, and why.
      </PaperSection>
      <PaperSection title="Applications">Track each job, with the exact resume you sent.</PaperSection>
    </aside>
  );
}

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  usePageTitle(mode === "register" ? "Create account" : "Sign in");
  const isRegister = mode === "register";
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState(isRegister && import.meta.env.DEV ? "demo@dawn.local" : "");
  const [password, setPassword] = useState(isRegister && import.meta.env.DEV ? "DemoPass123!" : "");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  // Set after a password reset.
  const notice = isRegister ? undefined : (location.state as { notice?: string } | null)?.notice;

  // Both routes share this page, so an error from one form must not follow the user to the other.
  useEffect(() => {
    setError("");
  }, [mode]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (isRegister) await register(name, email, password);
      else await login(email, password);
      const from = (location.state as { from?: string } | null)?.from || "/app";
      navigate(from, { replace: true });
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Something went wrong. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const form = (
    <>
      <h1 className={AUTH_TITLE}>{isRegister ? "Create your account" : "Sign in to dawn"}</h1>
      <p className="mt-2 text-muted-foreground">{isRegister ? "Your resumes and job checks are saved here." : "Pick up where you left off."}</p>
      {notice && <p className="mt-6 rounded-xl bg-success-soft px-3 py-2 text-sm text-success" role="status">{notice}</p>}
      <form className="mt-8 space-y-6" onSubmit={submit}>
        {isRegister && (
          <div className="space-y-2.5">
            <Label htmlFor="name" className={AUTH_LABEL}>Name</Label>
            <Input id="name" className={FIELD} value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" maxLength={120} required />
          </div>
        )}
        <div className="space-y-2.5">
          <Label htmlFor="email" className={AUTH_LABEL}>Email</Label>
          <Input id="email" className={FIELD} type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete={isRegister ? "email" : "username"} required />
        </div>
        <div>
          <PasswordField key={mode} label="Password" value={password} onChange={setPassword} autoComplete={isRegister ? "new-password" : "current-password"} hint={isRegister ? "Use at least 8 characters." : undefined} />
          {!isRegister && <Link to="/forgot-password" state={{ email }} className={cn(AUTH_LINK, "mt-2")}>Forgot your password?</Link>}
        </div>
        <AuthError>{error}</AuthError>
        <AuthSubmit busy={submitting}>{isRegister ? "Create account" : "Sign in"}</AuthSubmit>
      </form>
      {isRegister && <p className="mt-6 text-sm text-muted-foreground">You can delete your account and every file in it from Settings.</p>}
      {import.meta.env.DEV && !isRegister && <p className="mt-6 text-center text-xs text-muted-foreground">Local demo: demo@dawn.local / DemoPass123!</p>}
    </>
  );

  return (
    <AuthPageShell
      header={
        <>
          <span className="hidden text-slate-300 sm:inline">{isRegister ? "Already have an account?" : "New to dawn?"}</span>
          <Link to={isRegister ? "/login" : "/register"} className={cn(buttonVariants({ size: "sm" }), "whitespace-nowrap rounded-full border border-slate-400 bg-transparent px-4 font-semibold text-white shadow-none hover:bg-white/10 hover:opacity-100", NIGHT_FOCUS)}>
            {isRegister ? "Sign in" : "Create account"}
          </Link>
        </>
      }
    >
      {isRegister ? (
        <div className="mx-auto grid w-full max-w-md gap-20 lg:max-w-none lg:grid-cols-[minmax(0,6fr)_minmax(0,7fr)] lg:items-center">
          <div>{form}</div>
          <AccountPaper name={name} email={email} />
        </div>
      ) : <AuthCard>{form}</AuthCard>}
    </AuthPageShell>
  );
}
