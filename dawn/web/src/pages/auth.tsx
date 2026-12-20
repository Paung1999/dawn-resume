import { useState } from "react";
import { usePageTitle } from "@/lib/use-page-title";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { ApiError } from "@/lib/api";
import { DawnLogo } from "@/components/dawn-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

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

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-5 py-12">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-8 flex justify-center" aria-label="dawn home">
          <DawnLogo className="block w-32" />
        </Link>
        <Card className="border-white/10 bg-card">
          <CardHeader>
            <p className="eyebrow">{isRegister ? "Start fresh" : "Welcome back"}</p>
            <CardTitle className="mt-2 text-2xl">{isRegister ? "Create your dawn account" : "Sign in to your workspace"}</CardTitle>
            <CardDescription>
              {isRegister ? "Build resumes with a little more clarity." : "Your resume versions and analysis history are waiting."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={submit}>
              {isRegister && (
                <div className="space-y-2">
                  <Label htmlFor="name">Name</Label>
                  <Input id="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" autoComplete="name" required />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete={isRegister ? "email" : "username"} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input id="password" type={showPassword ? "text" : "password"} minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" autoComplete={isRegister ? "new-password" : "current-password"} className="pr-12" required />
                  <button
                    type="button"
                    onClick={() => setShowPassword((shown) => !shown)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    aria-controls="password"
                    className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                  </button>
                </div>
              </div>
              {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">{error}</p>}
              <Button className="w-full" size="lg" disabled={submitting}>
                {submitting ? "Working..." : isRegister ? "Create account" : "Sign in"}
              </Button>
            </form>
            <p className="mt-6 text-center text-sm text-muted-foreground">
              {isRegister ? "Already have an account? " : "New to dawn? "}
              <Link className="font-medium text-brand hover:underline" to={isRegister ? "/login" : "/register"}>
                {isRegister ? "Sign in" : "Create one"}
              </Link>
            </p>
            {import.meta.env.DEV && !isRegister && (
              <p className="mt-4 text-center text-xs text-muted-foreground">
                Local demo: demo@dawn.local / DemoPass123!
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

