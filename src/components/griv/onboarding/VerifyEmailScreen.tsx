import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, Mail, RefreshCw } from "lucide-react";
import { AuthLayout } from "@/components/griv/AuthLayout";
import {
  commitOnboardingState,
  getOnboardingState,
  normalizeEmail,
  OTP_RESEND_COOLDOWN_MS,
  resendVerificationCode,
  useOnboardingStore,
  verifyEmailCode,
} from "@/lib/onboarding";

export function VerifyEmailScreen({ initialEmail = "" }: { initialEmail?: string }) {
  const navigate = useNavigate();
  const { state } = useOnboardingStore();
  const targetEmail = normalizeEmail(
    initialEmail ||
      Object.values(state.verifications).find((v) => !v.consumed)?.email ||
      "",
  );
  const record = targetEmail ? state.verifications[targetEmail] : undefined;

  const [digits, setDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [cooldownSec, setCooldownSec] = useState(0);
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (!record) return;
    const tick = () => {
      const remaining = Math.max(
        0,
        Math.ceil((Date.parse(record.lastSentAt) + OTP_RESEND_COOLDOWN_MS - Date.now()) / 1000),
      );
      setCooldownSec(remaining);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [record?.lastSentAt]);

  const fullCode = digits.join("");
  const canSubmit = fullCode.length === 6 && Boolean(targetEmail);

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = Array.from({ length: 6 }, (_, idx) => pasted[idx] ?? "");
    setDigits(next);
    refs.current[Math.min(pasted.length, 5)]?.focus();
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setStatusMessage("");
    try {
      const current = getOnboardingState();
      const { state: nextState } = verifyEmailCode(current, targetEmail, fullCode);
      commitOnboardingState(nextState);
      await navigate({ to: "/welcome", replace: true });
    } catch (err) {
      const withState = err as Error & { nextState?: ReturnType<typeof getOnboardingState> };
      if (withState.nextState) {
        commitOnboardingState(withState.nextState);
      }
      setError(err instanceof Error ? err.message : "Verification failed.");
    }
  };

  const handleResend = () => {
    setError("");
    setStatusMessage("");
    try {
      const current = getOnboardingState();
      const { state: nextState } = resendVerificationCode(current, targetEmail);
      commitOnboardingState(nextState);
      setDigits(["", "", "", "", "", ""]);
      refs.current[0]?.focus();
      setStatusMessage("A new 6-digit verification code has been issued.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend verification code.");
    }
  };

  return (
    <AuthLayout
      aside={
        <h2 className="text-4xl font-semibold leading-tight tracking-tight">
          Keeping your business and your account secure.
        </h2>
      }
    >
      <Link
        to="/register"
        className="mb-6 inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" />
        Change email / Back
      </Link>

      <h1 className="text-3xl font-semibold tracking-tight">Verify your email.</h1>
      <p className="mt-2 text-muted-foreground">
        Enter the verification code sent to{" "}
        <span className="font-medium text-foreground">{targetEmail || "your email"}</span> to
        secure your Griv account.
      </p>

      {!targetEmail || !record ? (
        <div className="mt-6 rounded-xl border bg-card p-5 text-sm text-muted-foreground">
          No pending email verification was found.{" "}
          <Link to="/register" className="font-semibold text-primary hover:underline">
            Create your account
          </Link>{" "}
          or{" "}
          <Link to="/login" className="font-semibold text-primary hover:underline">
            log in
          </Link>
          .
        </div>
      ) : (
        <>
          <form className="mt-8" onSubmit={(e) => void handleVerify(e)}>
            <div className="flex gap-2" role="group" aria-label="Six-digit verification code">
              {digits.map((d, i) => (
                <input
                  key={i}
                  ref={(el) => {
                    refs.current[i] = el;
                  }}
                  aria-label={`Verification code digit ${i + 1}`}
                  value={d}
                  inputMode="numeric"
                  autoComplete={i === 0 ? "one-time-code" : "off"}
                  maxLength={1}
                  className="field h-14 text-center text-xl font-semibold tnum"
                  onPaste={handlePaste}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, "").slice(-1);
                    const next = [...digits];
                    next[i] = val;
                    setDigits(next);
                    setError("");
                    if (val && i < 5) refs.current[i + 1]?.focus();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Backspace" && !d && i > 0) {
                      refs.current[i - 1]?.focus();
                    }
                  }}
                />
              ))}
            </div>

            {error && (
              <p
                role="alert"
                className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-sm text-destructive"
              >
                {error}
              </p>
            )}
            {statusMessage && (
              <p role="status" className="mt-4 text-sm text-credit">
                {statusMessage}
              </p>
            )}

            <button type="submit" disabled={!canSubmit} className="btn btn-primary mt-6 w-full">
              Verify email
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between text-sm text-muted-foreground">
            <span>Didn&apos;t receive a code?</span>
            <button
              type="button"
              disabled={cooldownSec > 0}
              onClick={handleResend}
              className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {cooldownSec > 0 ? `Resend code (${cooldownSec}s)` : "Resend code"}
            </button>
          </div>

          <div className="mt-8 rounded-xl border border-primary/25 bg-cream p-4 text-xs">
            <div className="flex items-center gap-2 font-semibold text-foreground">
              <Mail className="h-4 w-4 text-primary" />
              Simulated inbox (browser-only mode)
            </div>
            <p className="mt-1.5 text-muted-foreground">
              No external email server is connected. Only this exact single-use code will verify{" "}
              <span className="font-medium text-foreground">{record.email}</span> (arbitrary codes
              are rejected):
            </p>
            <p
              data-testid="simulated-otp-code"
              className="mt-2 font-mono text-lg font-semibold tracking-[0.25em] text-foreground tnum"
            >
              {record.consumed ? "USED" : record.code}
            </p>
            <p className="mt-1 text-muted-foreground">
              Attempts used: {record.attempts}/{record.maxAttempts} · Expires in 10 minutes
            </p>
          </div>
        </>
      )}
    </AuthLayout>
  );
}