import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, KeyRound, Mail, TriangleAlert } from "lucide-react";
import { useState } from "react";

import { Logo } from "@/components/layout/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestPasswordReset, resetPassword } from "@/lib/local-auth";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset password · ColdChain Guardian" },
      { name: "description", content: "Reset your ColdChain Guardian password." },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [requested, setRequested] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const requestCode = async () => {
    setError("");
    setMessage("");

    if (!email.trim()) {
      setError("Enter your account email.");
      return;
    }

    setPending(true);

    try {
      await requestPasswordReset(email.trim());
      setRequested(true);
      setMessage("Your reset request was sent to the Operations Admin.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not request reset.");
    } finally {
      setPending(false);
    }
  };

  const submitReset = async () => {
    setError("");
    setMessage("");

    if (otp.length !== 6) {
      setError("Enter the 6-digit OTP provided by the administrator.");
      return;
    }

    if (newPassword.length < 8) {
      setError("New password must contain at least 8 characters.");
      return;
    }

    setPending(true);

    try {
      await resetPassword(email.trim(), otp, newPassword);
      setMessage("Password reset successfully. You can now sign in.");
      setTimeout(() => void router.navigate({ to: "/login" }), 900);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset password.");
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

        <div className="mt-8">
          <h1 className="text-[28px] font-bold tracking-tight">Reset password</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Request an OTP from your Operations Admin and create a new password.
          </p>
        </div>

        {error ? (
          <div className="mt-5 flex gap-3 rounded-lg bg-critical-soft px-3.5 py-3 text-sm">
            <TriangleAlert className="size-4 shrink-0 text-critical" />
            <p className="text-critical">{error}</p>
          </div>
        ) : null}

        {message ? (
          <div className="mt-5 rounded-lg bg-primary-soft px-3.5 py-3 text-sm text-primary">
            {message}
          </div>
        ) : null}

        <div className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="reset-email">Account email</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground" />
              <Input
                id="reset-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@company.com"
                className="h-12 pl-11"
              />
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => void requestCode()}
            className="h-11 w-full"
          >
            {pending ? "Requesting..." : "Request reset OTP"}
          </Button>

          {requested ? (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="reset-otp">OTP from Operations Admin</Label>
                <Input
                  id="reset-otp"
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))}
                  placeholder="000000"
                  className="h-12 text-center text-lg tracking-[0.4em]"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="new-password">New password</Label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="new-password"
                    type="password"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    placeholder="Minimum 8 characters"
                    className="h-12 pl-11"
                  />
                </div>
              </div>

              <Button
                type="button"
                disabled={pending}
                onClick={() => void submitReset()}
                className="h-12 w-full"
              >
                {pending ? "Resetting..." : "Reset password"}
              </Button>
            </>
          ) : null}
        </div>

        <div className="mt-7 text-center">
          <Link to="/login" className="inline-flex items-center gap-2 text-sm font-medium text-primary">
            <ArrowLeft className="size-4" />
            Back to team login
          </Link>
        </div>
      </main>
    </div>
  );
}
