import { useEffect, useState, type ReactNode } from "react";
import { usePageTitle } from "@/lib/use-page-title";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { ApiError } from "@/lib/api";
import { preloadPage } from "@/lib/pages";
import { AUTH_ERROR_ID, AUTH_LABEL, AUTH_LINK, AUTH_TITLE, AuthCard, AuthPageShell, AuthSubmit, FIELD, PasswordField } from "@/components/auth-form";
import { Dee } from "@/components/dee";
import { describeField, FormError } from "@/components/form-error";
import { NIGHT_FOCUS } from "@/components/public-header";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

function PaperSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-5">
      <p className="border-b border-slate-900 pb-[5px] text-[0.9375rem] font-semibold">{title}</p>
      <p className="mt-3">{children}</p>
    </div>
  );
}

/** A resume page that fills in with the name and email as they are typed. Paper is never themed, so it stays white. */
function AccountPaper({ name, email }: { name: string; email: string }) {
  return (
    <aside aria-label="What you can do with dawn" className="hidden lg:block">
      <Dee pose="hello" label="Dee waving hello from the top of a resume" className="ml-auto mr-9 w-[15.375rem]" />
      <div className="bg-white px-12 pb-12 pt-10 text-base leading-normal text-slate-900">
      <p className={cn("break-words text-[2rem] font-bold leading-normal tracking-[-0.03em]", !name.trim() && "text-slate-500")}>{name.trim() || "Your name"}</p>
      <p className="break-words text-slate-600">{email.trim() || "you@example.com"}</p>
      <PaperSection title="Experience">Upload the resume you have, or write a new one in seven steps.</PaperSection>
      <PaperSection title="Skills">
        Paste a job description and <mark className="box-decoration-clone rounded-[3px] bg-teal-300 px-[3px] py-0.5 text-slate-900">see which of yours match</mark>, which are missing, and why.
      </PaperSection>
      <PaperSection title="Applications">Track each job, with the exact resume you sent.</PaperSection>
      </div>
    </aside>
  );
}

type AuthField = "name" | "email" | "password";
type AuthFailure = { message: string; /** The fields the error is about. Empty when it is about something else, such as the connection. */ fields: AuthField[] };

function explainFailure(caught: unknown, name: string, password: string, isRegister: boolean): AuthFailure {
  if (!(caught instanceof ApiError)) return { message: "Something went wrong. Try again.", fields: [] };
  if (caught.code === "INVALID_CREDENTIALS") return { message: caught.message, fields: ["email", "password"] };
  if (caught.code === "EMAIL_IN_USE") return { message: caught.message, fields: ["email"] };
  // The server only says that something is invalid. The browser has checked the rest, so these are what is left.
  if (caught.code === "VALIDATION_ERROR") {
    if (isRegister && !name.trim()) return { message: "Enter your name.", fields: ["name"] };
    if (password.length < 8) return { message: "Enter a password of at least 8 characters.", fields: ["password"] };
    return { message: "Enter a valid email address, such as you@example.com.", fields: ["email"] };
  }
  return { message: caught.message, fields: [] };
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
  const [error, setError] = useState<AuthFailure | null>(null);
  const about = (field: AuthField) => error?.fields.includes(field);
  const [submitting, setSubmitting] = useState(false);
  const state = location.state as { from?: string; notice?: string } | null;
  // The page to open after signing in, set by the page that sent the person here.
  const from = state?.from;
  // Set after a password reset.
  const notice = isRegister ? undefined : state?.notice;

  // Both routes share this page, so an error from one form must not follow the user to the other.
  useEffect(() => {
    setError(null);
  }, [mode]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    preloadPage(from || "/app");
    try {
      if (isRegister) await register(name, email, password);
      else await login(email, password);
      navigate(from || "/app", { replace: true });
    } catch (caught) {
      setError(explainFailure(caught, name, password, isRegister));
    } finally {
      setSubmitting(false);
    }
  }

  const form = (
    <>
      <h1 className={AUTH_TITLE}>{isRegister ? "Create your account" : "Sign in to dawn"}</h1>
      <p className="mt-2 text-muted-foreground">{isRegister ? "Your resumes and job checks are saved here." : "Pick up where you left off."}</p>
      {notice && <p className="mt-6 rounded-control bg-success-soft px-3 py-2 text-sm text-success" role="status">{notice}</p>}
      <form className="mt-6 space-y-[1.375rem]" onSubmit={submit}>
        {isRegister && (
          <div className="space-y-2">
            <Label htmlFor="name" className={AUTH_LABEL}>Name</Label>
            <Input id="name" className={FIELD} value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" maxLength={120} {...describeField({ error: about("name") && AUTH_ERROR_ID })} required />
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="email" className={AUTH_LABEL}>Email</Label>
          <Input id="email" className={FIELD} type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete={isRegister ? "email" : "username"} {...describeField({ error: about("email") && AUTH_ERROR_ID })} required />
        </div>
        <div>
          <PasswordField key={mode} label="Password" value={password} onChange={setPassword} autoComplete={isRegister ? "new-password" : "current-password"} hint={isRegister ? "Use at least 8 characters." : undefined} invalid={about("password")} />
          {!isRegister && <Link to="/forgot-password" state={{ email, from }} className={cn(AUTH_LINK, "mt-2")}>Forgot your password?</Link>}
        </div>
        <FormError id={AUTH_ERROR_ID} className="text-sm">{error?.message}</FormError>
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
          <Link to={isRegister ? "/login" : "/register"} state={{ from }} className={cn(buttonVariants(), "whitespace-nowrap border border-slate-400 bg-transparent px-[1.125rem] text-white shadow-none hover:bg-white/10 hover:opacity-100", NIGHT_FOCUS)}>
            {isRegister ? "Sign in" : "Create account"}
          </Link>
        </>
      }
    >
      {isRegister ? (
        <div className="mx-auto grid w-full max-w-md lg:max-w-none lg:grid-cols-[minmax(0,1fr)_minmax(0,1.16fr)] lg:gap-[5.5rem] lg:items-center">
          <div>{form}</div>
          <AccountPaper name={name} email={email} />
        </div>
      ) : <AuthCard>{form}</AuthCard>}
    </AuthPageShell>
  );
}
