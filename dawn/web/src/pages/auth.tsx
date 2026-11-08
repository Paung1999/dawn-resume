import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { ApiError } from "@/lib/api";
import { DawnLogo } from "@/components/dawn-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const isRegister = mode === "register";
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState(isRegister && import.meta.env.DEV ? "demo@dawn.local" : "");
  const [password, setPassword] = useState(isRegister && import.meta.env.DEV ? "DemoPass123!" : "");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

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
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-5 py-12">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-8 flex justify-center" aria-label="dawn home">
          <DawnLogo className="block w-32" />
        </Link>
        <Card className="border-white/10 bg-white">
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
                  <Input id="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" required />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" required />
              </div>
              {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
              <Button className="w-full" size="lg" disabled={submitting}>
                {submitting ? "Working..." : isRegister ? "Create account" : "Sign in"}
              </Button>
            </form>
            <p className="mt-6 text-center text-sm text-muted-foreground">
              {isRegister ? "Already have an account? " : "New to dawn? "}
              <Link className="font-medium text-teal-700 hover:underline" to={isRegister ? "/login" : "/register"}>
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
    </div>
  );
}

