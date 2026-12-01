import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { Field } from "@/components/griv/rebuild/Register";
import { platformHead } from "@/lib/sim/rebuild/head";

export const Route = createFileRoute("/reset-password")({
  head: () =>
    platformHead(
      "Reset password",
      "Choose a new password for your Griv account.",
    ),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const hash = typeof window !== "undefined" ? window.location.hash : "";
    if (hash.includes("type=recovery")) {
      setReady(true);
    }
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") {
        setReady(true);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const { error: updateErr } = await supabase.auth.updateUser({ password });
      if (updateErr) throw updateErr;
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update password.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-card text-foreground">
      <header className="flex items-center justify-between border-b bg-blackwood px-6 py-5 text-blackwood-foreground">
        <Link to="/">
          <img src="/brand/primary.transparent.logo.png" alt="Griv" className="w-24" />
        </Link>
      </header>
      <main className="mx-auto max-w-md px-6 py-16">
        {done ? (
          <div className="rounded-lg border p-6 text-center">
            <CheckCircle2 className="mx-auto size-8 text-credit" />
            <h1 className="mt-4 text-2xl font-semibold">Password updated</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Your Griv account password has been changed.
            </p>
            <Button
              className="mt-6 w-full"
              onClick={() => void navigate({ to: "/account/welcome", replace: true })}
            >
              Continue to your account
              <ArrowRight />
            </Button>
          </div>
        ) : !ready ? (
          <div className="rounded-lg border p-6">
            <h1 className="text-2xl font-semibold">Open your recovery link</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              This page requires a valid password recovery link sent to your email.
            </p>
            <Button variant="outline" className="mt-5" asChild>
              <Link to="/auth" search={{ mode: "forgot" }}>
                Request a new reset link
              </Link>
            </Button>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={(e) => void handleReset(e)}>
            <h1 className="text-3xl font-semibold">Set a new password</h1>
            <p className="text-sm text-muted-foreground">
              Choose a new password for your Griv account.
            </p>
            <Field label="New password">
              <input
                required
                type="password"
                className="field"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            <Field label="Confirm new password">
              <input
                required
                type="password"
                className="field"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </Field>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? "Saving…" : "Update password"}
              <ArrowRight />
            </Button>
          </form>
        )}
      </main>
    </div>
  );
}