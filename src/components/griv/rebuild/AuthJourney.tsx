import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, CheckCircle2, Mail, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import {
  AUTH_SESSION_QUERY_KEY,
  rememberPostAuthRedirect,
  sanitizeRedirect,
  setPreferredMode,
  useAccountSession,
} from "@/lib/account/auth";
import { Field } from "./Register";

export function AuthJourney({
  initialMode = "signup",
  redirectTo,
}: {
  initialMode?: "signup" | "signin" | "forgot";
  redirectTo?: string;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: session } = useAccountSession();
  const [mode, setMode] = useState<"signup" | "signin" | "forgot">(initialMode);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<"confirm-email" | "reset-sent" | null>(null);

  const destination = sanitizeRedirect(redirectTo, "/account/welcome");

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (session?.user) {
      setPreferredMode("account");
      void navigate({ to: destination as never, replace: true });
    }
  }, [session?.user, destination, navigate]);

  const handleOAuth = async (provider: "google" | "lovable") => {
    setError("");
    setBusy(true);
    rememberPostAuthRedirect(destination);
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: `${window.location.origin}/auth/callback`,
      });
      if ("error" in result && result.error) {
        setError(result.error.message || "Unable to complete sign-in.");
        setBusy(false);
        return;
      }
      if (!("redirected" in result && result.redirected)) {
        setPreferredMode("account");
        await queryClient.invalidateQueries({ queryKey: AUTH_SESSION_QUERY_KEY });
        await navigate({ to: destination as never, replace: true });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to start sign-in.");
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice(null);

    if (!/\S+@\S+\.\S+/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "forgot") {
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (resetErr) throw resetErr;
        setNotice("reset-sent");
        return;
      }

      if (password.length < 6) {
        setError("Password must be at least 6 characters.");
        return;
      }

      if (mode === "signup") {
        if (!displayName.trim()) {
          setError("Enter your full name for your Griv account.");
          return;
        }
        rememberPostAuthRedirect(destination);
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
            data: {
              display_name: displayName.trim(),
              phone: phone.trim(),
              job_title: jobTitle.trim(),
            },
          },
        });
        if (signUpErr) throw signUpErr;
        if (!data.session) {
          setNotice("confirm-email");
          return;
        }
        setPreferredMode("account");
        await queryClient.invalidateQueries({ queryKey: AUTH_SESSION_QUERY_KEY });
        await navigate({ to: destination as never, replace: true });
        return;
      }

      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInErr) throw signInErr;
      setPreferredMode("account");
      await queryClient.invalidateQueries({ queryKey: AUTH_SESSION_QUERY_KEY });
      await navigate({ to: destination as never, replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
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
        <Button
          variant="ghost"
          asChild
          className="text-blackwood-foreground hover:bg-blackwood-foreground/10 hover:text-blackwood-foreground"
        >
          <Link to="/register">
            <ArrowLeft />
            All start options
          </Link>
        </Button>
      </header>

      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-10 md:grid-cols-[280px_1fr] md:gap-20 md:py-16">
        <aside>
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
            JOURNEY A · GRIV ACCOUNT
          </p>
          <h1 className="mt-4 text-3xl font-semibold">
            One personal identity.
            <br />
            Every business you run.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Personal details belong to your Griv account—never repeated when you register your first
            business, add another business, or accept a team invitation.
          </p>
          <div className="mt-8 space-y-3 border-t pt-5 text-xs text-muted-foreground">
            <p className="flex items-center gap-2 font-medium text-foreground">
              <ShieldCheck className="size-4 text-primary" />
              Separate from Demo / Training
            </p>
            <p>
              Creating a Griv account uses real authentication. Want to explore with fictional data
              instead?
            </p>
            <Button variant="link" asChild className="h-auto p-0 text-xs">
              <Link to="/explore">
                Explore Griv with fictional data
                <ArrowRight />
              </Link>
            </Button>
          </div>
        </aside>

        <section className="max-w-lg">
          {notice === "confirm-email" ? (
            <div className="rounded-lg border border-border bg-muted/30 p-6">
              <Mail className="size-8 text-primary" />
              <h2 className="mt-4 text-2xl font-semibold">Check your email to confirm</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                We sent a confirmation link to <span className="font-medium text-foreground">{email}</span>.
                You are not signed in until you open that link. Once confirmed, you will continue to{" "}
                <span className="font-medium text-foreground">
                  {destination === "/invitations" ? "your invitations" : "business registration"}
                </span>
                .
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button variant="outline" onClick={() => { setNotice(null); setMode("signin"); }}>
                  Go to sign in
                </Button>
                <Button variant="ghost" asChild>
                  <Link to="/explore">Explore fictional Demo meanwhile</Link>
                </Button>
              </div>
            </div>
          ) : notice === "reset-sent" ? (
            <div className="rounded-lg border border-border bg-muted/30 p-6">
              <CheckCircle2 className="size-8 text-credit" />
              <h2 className="mt-4 text-2xl font-semibold">Password reset link sent</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                If an account exists for <span className="font-medium text-foreground">{email}</span>,
                open the email link to set a new password.
              </p>
              <Button className="mt-6" variant="outline" onClick={() => { setNotice(null); setMode("signin"); }}>
                Back to sign in
              </Button>
            </div>
          ) : (
            <>
              <div className="mb-6 flex gap-2 border-b pb-3">
                <Button
                  type="button"
                  variant={mode === "signup" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => { setMode("signup"); setError(""); }}
                >
                  Create account
                </Button>
                <Button
                  type="button"
                  variant={mode === "signin" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => { setMode("signin"); setError(""); }}
                >
                  Sign in
                </Button>
              </div>

              <h2 className="text-3xl font-semibold">
                {mode === "signup"
                  ? "Create your Griv account"
                  : mode === "signin"
                    ? "Sign in to Griv"
                    : "Reset your password"}
              </h2>
              <p className="mb-6 mt-2 text-sm text-muted-foreground">
                {mode === "signup"
                  ? "After signing in, register your first business or accept a team invitation."
                  : mode === "signin"
                    ? "Access your registered businesses or pending invitations."
                    : "Enter your account email and we will send a recovery link."}
              </p>

              {mode !== "forgot" && (
                <div className="mb-6 grid gap-3 sm:grid-cols-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void handleOAuth("google")}
                  >
                    Continue with Google
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void handleOAuth("lovable")}
                  >
                    Continue with Lovable
                  </Button>
                </div>
              )}

              <form className="space-y-4" onSubmit={(e) => void handleSubmit(e)}>
                {mode === "signup" && (
                  <Field label="Full name">
                    <input
                      required
                      className="field"
                      autoComplete="name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                    />
                  </Field>
                )}

                <Field label="Email address">
                  <input
                    required
                    type="email"
                    className="field"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </Field>

                {mode !== "forgot" && (
                  <Field label="Password">
                    <input
                      required
                      type="password"
                      className="field"
                      autoComplete={mode === "signup" ? "new-password" : "current-password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </Field>
                )}

                {mode === "signup" && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Phone number (optional)">
                      <input
                        type="tel"
                        className="field"
                        autoComplete="tel"
                        placeholder="+234 800 000 0000"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </Field>
                    <Field label="Job title (optional)">
                      <input
                        className="field"
                        placeholder="e.g. Founder, Manager"
                        value={jobTitle}
                        onChange={(e) => setJobTitle(e.target.value)}
                      />
                    </Field>
                  </div>
                )}

                {mode === "signin" && (
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="link"
                      className="h-auto p-0 text-xs"
                      onClick={() => { setMode("forgot"); setError(""); }}
                    >
                      Forgot password?
                    </Button>
                  </div>
                )}

                {error && (
                  <p role="alert" className="text-sm text-destructive">
                    {error}
                  </p>
                )}

                <Button type="submit" size="lg" className="w-full" disabled={busy}>
                  {busy
                    ? "Please wait…"
                    : mode === "signup"
                      ? "Create Griv account"
                      : mode === "signin"
                        ? "Sign in"
                        : "Send reset link"}
                  <ArrowRight />
                </Button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}