import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Check, Eye, EyeOff } from "lucide-react";
import { AuthLayout, FieldGroup } from "@/components/griv/AuthLayout";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAccountSession, sanitizeRedirect } from "@/lib/account/auth";
import {
  commitOnboardingState,
  evaluatePasswordStrength,
  getOnboardingState,
  loginAccount,
  registerAccount,
} from "@/lib/onboarding";

const BENEFITS = [
  "Manage every operation from one place.",
  "Sell, serve and manage inventory.",
  "Manage staff and business finances.",
  "Grow from one business to many.",
];

export function GetStartedScreen({
  initialMode = "signup",
  redirectTo,
}: {
  initialMode?: "signup" | "signin";
  redirectTo?: string;
}) {
  const navigate = useNavigate();
  const { data: session } = useAccountSession();
  const [mode, setMode] = useState<"signup" | "signin">(initialMode);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [legalDialog, setLegalDialog] = useState<"terms" | "privacy" | null>(null);

  const destination = sanitizeRedirect(redirectTo, "/workspace");
  const strength = evaluatePasswordStrength(password);

  useEffect(() => {
    setMode(initialMode);
    setError("");
  }, [initialMode]);

  useEffect(() => {
    if (session?.user) {
      void navigate({ to: destination as never, replace: true });
    }
  }, [session?.user, destination, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      if (mode === "signup") {
        const current = getOnboardingState();
        const { state: nextState, account } = registerAccount(current, {
          firstName,
          lastName,
          email,
          phone,
          password,
        });
        commitOnboardingState(nextState);
        await navigate({
          to: "/verify",
          search: { email: account.email },
        });
        return;
      }

      const current = getOnboardingState();
      const { state: nextState, account, requiresVerification } = loginAccount(
        current,
        email,
        password,
      );
      commitOnboardingState(nextState);
      if (requiresVerification) {
        await navigate({
          to: "/verify",
          search: { email: account.email },
        });
        return;
      }
      await navigate({ to: destination as never, replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete your request.");
    }
  };

  return (
    <>
      <AuthLayout
        topRight={
          mode === "signup" ? (
            <>
              Already have an account?{" "}
              <Link to="/login" className="font-semibold text-primary hover:underline">
                Log in
              </Link>
            </>
          ) : (
            <>
              New to Griv?{" "}
              <Link to="/register" className="font-semibold text-primary hover:underline">
                Create account
              </Link>
            </>
          )
        }
        aside={
          <div>
            <h2 className="text-4xl font-semibold leading-tight tracking-tight">
              Everything you need to run your business.
            </h2>
            <ul className="mt-8 space-y-3.5 text-sm text-blackwood-foreground/80">
              {BENEFITS.map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary/20 text-primary">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        }
      >
        {mode === "signup" ? (
          <>
            <h1 className="text-3xl font-semibold tracking-tight">
              Let&apos;s get your business running.
            </h1>
            <p className="mt-2 text-muted-foreground">
              Create your Griv account and manage your businesses from one place.
            </p>
          </>
        ) : (
          <>
            <h1 className="text-3xl font-semibold tracking-tight">Welcome back.</h1>
            <p className="mt-2 text-muted-foreground">Log in to your Griv account.</p>
          </>
        )}

        <form className="mt-7 space-y-4" onSubmit={(e) => void handleSubmit(e)} noValidate>
          {mode === "signup" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <FieldGroup label="First name">
                <input
                  required
                  className="field"
                  autoComplete="given-name"
                  placeholder="Amara"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  maxLength={80}
                />
              </FieldGroup>
              <FieldGroup label="Last name">
                <input
                  required
                  className="field"
                  autoComplete="family-name"
                  placeholder="Okonkwo"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  maxLength={80}
                />
              </FieldGroup>
            </div>
          )}

          <FieldGroup label="Work email">
            <input
              required
              type="email"
              className="field"
              autoComplete="email"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={255}
            />
          </FieldGroup>

          {mode === "signup" && (
            <FieldGroup label="Phone number (optional)">
              <input
                type="tel"
                className="field"
                autoComplete="tel"
                placeholder="+234 800 000 0000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={40}
              />
            </FieldGroup>
          )}

          <FieldGroup label="Password">
            <div className="relative">
              <input
                required
                type={showPassword ? "text" : "password"}
                className="field pr-11"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                placeholder={mode === "signup" ? "At least 8 characters" : "Enter your password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                maxLength={128}
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </FieldGroup>

          {mode === "signup" && password.length > 0 && (
            <div className="space-y-1.5" aria-live="polite">
              <div className="flex gap-1.5">
                {[1, 2, 3, 4].map((level) => (
                  <span
                    key={level}
                    className={`h-1.5 flex-1 rounded-full transition-colors ${
                      strength.score >= level
                        ? strength.score >= 3
                          ? "bg-credit"
                          : "bg-primary"
                        : "bg-muted"
                    }`}
                  />
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                Password strength: <span className="font-medium text-foreground">{strength.label}</span>{" "}
                · Use 8+ characters with mixed case, numbers, and a symbol.
              </p>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-sm text-destructive">
              {error}
            </p>
          )}

          <button type="submit" className="btn btn-primary w-full">
            {mode === "signup" ? "Create account" : "Log in"}
            <ArrowRight className="h-4 w-4" />
          </button>

          {mode === "signup" && (
            <p className="text-center text-xs leading-relaxed text-muted-foreground">
              By creating an account, you agree to Griv&apos;s{" "}
              <button
                type="button"
                onClick={() => setLegalDialog("terms")}
                className="font-medium text-foreground underline underline-offset-2 hover:text-primary"
              >
                Terms of Service
              </button>{" "}
              and{" "}
              <button
                type="button"
                onClick={() => setLegalDialog("privacy")}
                className="font-medium text-foreground underline underline-offset-2 hover:text-primary"
              >
                Privacy Policy
              </button>
              .
            </p>
          )}
        </form>

        <div className="mt-8 border-t pt-5">
          <p className="text-xs text-muted-foreground">
            Browser-only mode: accounts, verification codes, drafts, and business setups are saved
            locally in this browser.
          </p>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">
            <Link to="/serve" className="font-medium text-primary hover:underline">
              Open Griv Serve simulator →
            </Link>
            <Link to="/retail" className="font-medium text-primary hover:underline">
              Open Griv Retail simulator →
            </Link>
          </div>
        </div>
      </AuthLayout>

      <Dialog open={legalDialog !== null} onOpenChange={(open) => { if (!open) setLegalDialog(null); }}>
        <DialogContent>
          <DialogTitle>
            {legalDialog === "terms" ? "Griv Terms of Service" : "Griv Privacy Policy"}
          </DialogTitle>
          <DialogDescription>
            {legalDialog === "terms"
              ? "Creating a Griv account sets up your personal identity only. Business verification, payment activation, and regulated product capabilities remain separate."
              : "In this browser-only build, your account, verification codes, drafts, and business records stay in your browser's local storage and are not transmitted to an external backend."}
          </DialogDescription>
        </DialogContent>
      </Dialog>
    </>
  );
}