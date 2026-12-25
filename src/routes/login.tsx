import { createFileRoute, redirect, useRouter, Link } from "@tanstack/react-router";
import { Mail, Lock, TriangleAlert } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Logo } from "@/components/layout/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loginWithPassword } from "@/lib/local-auth";
import { compact, strParam } from "@/lib/search-params";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { error?: string; error_description?: string } =>
    compact({
      error: strParam(search, "error"),
      error_description: strParam(search, "error_description"),
    }),
  beforeLoad: () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("cloudopshub_access_token") : null;
    if (token) throw redirect({ to: "/dashboard" });
  },
  head: () => ({
    meta: [
      { title: "Sign in · ColdChain Guardian" },
      { name: "description", content: "Sign in to manage your cold-chain network." },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Email and password are required.");
      return;
    }

    setPending(true);

    try {
      await loginWithPassword(email.trim(), password);
      await router.navigate({ to: "/dashboard" });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to sign in.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <main className="panel w-full max-w-[440px] px-7 py-9 shadow-overlay sm:px-10">
        <div className="flex justify-center">
          <Logo />
        </div>

        <h1 className="mt-8 text-[28px] font-bold leading-tight tracking-tight">
          Welcome back
        </h1>

        <p className="mt-1.5 text-[15px] text-muted-foreground">
          Sign in to manage your cold-chain network.
        </p>

        {error ? (
          <div role="alert" className="mt-5 flex gap-3 rounded-lg bg-critical-soft px-3.5 py-3 text-sm">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-critical" />
            <p className="text-critical">{error}</p>
          </div>
        ) : null}

        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Work email</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="h-12 rounded-lg bg-card pl-11 text-[15px]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground" />
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="h-12 rounded-lg bg-card pl-11 text-[15px]"
              />
            </div>
          </div>

          <Button
            type="submit"
            disabled={pending}
            className="h-12 w-full rounded-lg text-[15px] font-semibold hover:bg-primary-hover"
          >
            {pending ? "Signing in..." : "Sign in"}
          </Button>
        </form>

        <div className="mt-4 text-right">
          <Link
            to="/reset-password"
            className="text-sm font-medium text-primary hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <div className="mt-4">
          <Link
            to="/track"
            className="flex h-12 w-full items-center justify-center rounded-lg border border-primary/30 bg-primary-soft text-[15px] font-semibold text-primary transition-colors hover:bg-primary/10"
          >
            Track a shipment without signing in
          </Link>
        </div>
        <p className="mt-6 text-center text-[13px] leading-relaxed text-muted-foreground">
          Contact an Operations Admin if you need access to ColdChain Guardian.
        </p>
      </main>
    </div>
  );
}
