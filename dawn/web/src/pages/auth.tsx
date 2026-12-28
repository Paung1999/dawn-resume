import { useEffect, useState, type ReactNode } from "react";
import { usePageTitle } from "@/lib/use-page-title";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { ApiError } from "@/lib/api";
import { NIGHT_FOCUS, PUBLIC_CONTAINER, PublicHeader } from "@/components/public-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const FIELD = "h-12 border-slate-500 text-base dark:border-input";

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
  const [showPassword, setShowPassword] = useState(false);

  // Both routes share this page, so an error from one form must not follow the user to the other.
  useEffect(() => {
    setError("");
    setShowPassword(false);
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
      <h1 className="text-[2rem] font-extrabold leading-tight tracking-[-0.03em] sm:text-4xl">{isRegister ? "Create your account" : "Sign in to dawn"}</h1>
      <p className="mt-2 text-muted-foreground">{isRegister ? "Your resumes and job checks are saved here." : "Pick up where you left off."}</p>
      <form className="mt-8 space-y-6" onSubmit={submit}>
        {isRegister && (
          <div className="space-y-2.5">
            <Label htmlFor="name" className="block text-sm font-semibold leading-none">Name</Label>
            <Input id="name" className={FIELD} value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" maxLength={120} required />
          </div>
        )}
        <div className="space-y-2.5">
          <Label htmlFor="email" className="block text-sm font-semibold leading-none">Email</Label>
          <Input id="email" className={FIELD} type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete={isRegister ? "email" : "username"} required />
        </div>
        <div>
          <Label htmlFor="password" className="block text-sm font-semibold leading-none">Password</Label>
          <div className="relative mt-2.5">
            <Input id="password" className={cn(FIELD, "pr-20")} type={showPassword ? "text" : "password"} minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={isRegister ? "new-password" : "current-password"} aria-describedby={isRegister ? "password-hint" : undefined} required />
            <button
              type="button"
              onClick={() => setShowPassword((shown) => !shown)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-controls="password"
              className="absolute inset-y-0 right-0 rounded-r-xl px-4 text-sm font-semibold text-brand hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          {isRegister && <p id="password-hint" className="mt-2 text-sm text-muted-foreground">Use at least 8 characters.</p>}
        </div>
        {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">{error}</p>}
        <Button className="w-full rounded-full bg-brand font-semibold text-brand-foreground shadow-none focus-visible:ring-offset-2 focus-visible:ring-offset-background" size="lg" disabled={submitting}>
          {submitting ? "Working..." : isRegister ? "Create account" : "Sign in"}
        </Button>
      </form>
      {isRegister && <p className="mt-6 text-sm text-muted-foreground">You can delete your account and every file in it from Settings.</p>}
      {import.meta.env.DEV && !isRegister && <p className="mt-6 text-center text-xs text-muted-foreground">Local demo: demo@dawn.local / DemoPass123!</p>}
    </>
  );

  return (
    <div className="public-site flex min-h-screen flex-col bg-secondary text-foreground dark:bg-background">
      <PublicHeader>
        <div className="ml-auto flex items-center gap-4 text-[0.9375rem]">
          <span className="hidden text-slate-300 sm:inline">{isRegister ? "Already have an account?" : "New to dawn?"}</span>
          <Link to={isRegister ? "/login" : "/register"} className={cn(buttonVariants({ size: "sm" }), "whitespace-nowrap rounded-full border border-slate-400 bg-transparent px-4 font-semibold text-white shadow-none hover:bg-white/10 hover:opacity-100", NIGHT_FOCUS)}>
            {isRegister ? "Sign in" : "Create account"}
          </Link>
        </div>
      </PublicHeader>
      <main className={cn(PUBLIC_CONTAINER, "flex flex-1 flex-col justify-center py-10 sm:py-16")}>
        {isRegister ? (
          <div className="mx-auto grid w-full max-w-md gap-20 lg:max-w-none lg:grid-cols-[minmax(0,6fr)_minmax(0,7fr)] lg:items-center">
            <div>{form}</div>
            <AccountPaper name={name} email={email} />
          </div>
        ) : (
          <div className="mx-auto w-full max-w-[31rem] rounded-2xl bg-card px-5 py-8 shadow-[0_1px_2px_rgba(15,23,42,0.18),0_18px_40px_-18px_rgba(15,23,42,0.35)] dark:border sm:p-12">{form}</div>
        )}
      </main>
    </div>
  );
}
