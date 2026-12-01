import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Check, ChevronLeft } from "lucide-react";
import { Logo } from "@/components/griv/Logo";
import { useAccountSession } from "@/lib/account/auth";
import { setActiveAccountBusinessId } from "@/lib/account/workspace";
import {
  commitOnboardingState,
  createBusinessFromOnboarding,
  getAuthorizedOrganizations,
  getOnboardingState,
  getOrCreateActiveDraft,
  ONBOARDING_STEPS,
  saveOnboardingDraft,
  useOnboardingStore,
  validateOnboardingStep,
  type BusinessOnboardingDraft,
} from "@/lib/onboarding";
import { Step1Business, Step2Location, Step3Activities } from "./StepsEarly";
import { Step4Money, Step5Needs, Step6Workspace, Step7Review } from "./StepsLate";

export function BusinessOnboardingWizard() {
  const navigate = useNavigate();
  const { data: session, isLoading: sessionLoading } = useAccountSession();
  const { state, hydrated } = useOnboardingStore();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const user = session?.user ?? null;

  const activeDraft = user
    ? state.drafts.find((d) => d.ownerUserId === user.id && d.status === "in_progress") ?? null
    : null;

  useEffect(() => {
    if (!hydrated || !user || activeDraft) return;
    const current = getOnboardingState();
    const { state: nextState } = getOrCreateActiveDraft(current, user.id);
    if (nextState !== current) {
      commitOnboardingState(nextState);
    }
  }, [hydrated, user, activeDraft]);

  if (sessionLoading || !hydrated) {
    return (
      <div className="grid min-h-screen place-items-center bg-background text-sm text-muted-foreground">
        Loading business onboarding…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <div className="px-8 py-7">
          <Link to="/">
            <Logo className="h-7" />
          </Link>
        </div>
        <div className="mx-auto flex max-w-lg flex-1 flex-col justify-center px-6 pb-20 text-center">
          <p className="label-caps">VERIFIED ACCOUNT REQUIRED</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">
            Sign in with a verified Griv account.
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Create your account and verify your email first so your business onboarding draft is
            saved securely to your identity.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link to="/register" className="btn btn-primary">
              Create account
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/login" className="btn btn-outline">
              Log in
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!activeDraft) {
    return (
      <div className="grid min-h-screen place-items-center bg-background text-sm text-muted-foreground">
        Preparing your business draft…
      </div>
    );
  }

  const step = Math.max(0, Math.min(ONBOARDING_STEPS.length - 1, activeDraft.currentStep));
  const authorizedOrgs = getAuthorizedOrganizations(state, user.id);
  const authorizedOrgIds = authorizedOrgs.map((o) => o.id);

  const patchDraft = (patch: Partial<BusinessOnboardingDraft>) => {
    setErrors({});
    setSubmitError("");
    const current = getOnboardingState();
    const { state: nextState } = saveOnboardingDraft(current, user.id, activeDraft.id, patch);
    commitOnboardingState(nextState);
  };

  const goToStep = (targetStep: number) => {
    if (targetStep < 0 || targetStep >= ONBOARDING_STEPS.length) return;
    if (targetStep < step) {
      setErrors({});
      setSubmitError("");
      patchDraft({ currentStep: targetStep });
      return;
    }
    // Moving forward requires passing every intermediate step's validation
    for (let s = step; s < targetStep; s++) {
      const res = validateOnboardingStep(s, activeDraft, authorizedOrgIds);
      if (!res.valid) {
        setErrors(res.errors);
        if (s !== step) {
          patchDraft({ currentStep: s });
        }
        return;
      }
    }
    setErrors({});
    patchDraft({ currentStep: targetStep });
  };

  const handleContinue = async () => {
    if (step < ONBOARDING_STEPS.length - 1) {
      const res = validateOnboardingStep(step, activeDraft, authorizedOrgIds);
      if (!res.valid) {
        setErrors(res.errors);
        return;
      }
      setErrors({});
      patchDraft({ currentStep: step + 1 });
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (submitting) return;
    setSubmitting(true);
    setSubmitError("");
    try {
      const current = getOnboardingState();
      const { state: nextState, result } = createBusinessFromOnboarding(
        current,
        user.id,
        activeDraft.id,
        activeDraft.idempotencyKey,
      );
      commitOnboardingState(nextState);
      setActiveAccountBusinessId(result.businessId);
      await navigate({
        to: "/setup-complete",
        search: { businessId: result.businessId },
        replace: true,
      });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Could not create your business.");
      setSubmitting(false);
    }
  };

  const progressPct = ((step + 1) / ONBOARDING_STEPS.length) * 100;

  return (
    <div className="grid min-h-screen lg:grid-cols-[360px_1fr]">
      <aside className="hidden flex-col border-r bg-cream p-10 lg:flex">
        <Link to="/workspace">
          <Logo className="h-7" />
        </Link>
        <h2 className="mt-14 text-2xl font-semibold tracking-tight">Get your business ready.</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          One short step at a time. You can change anything later.
        </p>
        <ol className="mt-10 space-y-1">
          {ONBOARDING_STEPS.map((label, i) => {
            const done = i < step;
            const active = i === step;
            const disabled = i > step;
            return (
              <li key={label}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => goToStep(i)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                    active
                      ? "bg-card font-semibold shadow-sm"
                      : done
                        ? "text-foreground hover:bg-card/60"
                        : "cursor-not-allowed text-muted-foreground"
                  }`}
                >
                  <span
                    className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-semibold ${
                      done
                        ? "bg-blackwood text-blackwood-foreground"
                        : active
                          ? "bg-primary text-primary-foreground"
                          : "border border-input"
                    }`}
                  >
                    {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                  </span>
                  {label}
                </button>
              </li>
            );
          })}
        </ol>
        <p className="mt-auto text-xs text-muted-foreground">
          Draft saved automatically · Browser storage
        </p>
      </aside>

      <main className="flex min-h-screen flex-col bg-background">
        <div className="h-1 bg-muted">
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="flex items-center justify-between px-6 py-5 lg:px-12">
          <div className="flex items-center gap-3">
            <Link to="/workspace" className="lg:hidden">
              <Logo className="h-6" />
            </Link>
            {step > 0 ? (
              <button
                type="button"
                onClick={() => goToStep(step - 1)}
                className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
              >
                <ChevronLeft className="h-4 w-4" />
                Back
              </button>
            ) : (
              <Link
                to="/workspace"
                className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
              >
                <ChevronLeft className="h-4 w-4" />
                Workspace
              </Link>
            )}
          </div>
          <span className="label-caps">
            STEP {step + 1} OF {ONBOARDING_STEPS.length}
          </span>
        </div>

        <div className="flex flex-1 justify-center px-6 pb-12 lg:px-12">
          <div key={step} className="w-full max-w-[620px] animate-in fade-in slide-in-from-bottom-2 duration-300">
            {step === 0 && (
              <Step1Business draft={activeDraft} errors={errors} onPatch={patchDraft} />
            )}
            {step === 1 && (
              <Step2Location draft={activeDraft} errors={errors} onPatch={patchDraft} />
            )}
            {step === 2 && (
              <Step3Activities draft={activeDraft} errors={errors} onPatch={patchDraft} />
            )}
            {step === 3 && (
              <Step4Money draft={activeDraft} errors={errors} onPatch={patchDraft} />
            )}
            {step === 4 && <Step5Needs draft={activeDraft} onPatch={patchDraft} />}
            {step === 5 && (
              <Step6Workspace
                draft={activeDraft}
                errors={errors}
                authorizedOrganizations={authorizedOrgs}
                userId={user.id}
                onPatch={patchDraft}
              />
            )}
            {step === 6 && (
              <Step7Review
                draft={activeDraft}
                authorizedOrganizations={authorizedOrgs}
                userId={user.id}
              />
            )}

            {submitError && (
              <p
                role="alert"
                className="mt-6 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
              >
                {submitError}
              </p>
            )}

            <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t pt-6">
              <Link to="/workspace" className="btn btn-ghost px-0 text-sm">
                Save and finish later
              </Link>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleContinue()}
                className="btn btn-primary min-w-40"
              >
                {step === ONBOARDING_STEPS.length - 1
                  ? submitting
                    ? "Creating business…"
                    : "Create business"
                  : "Continue"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}