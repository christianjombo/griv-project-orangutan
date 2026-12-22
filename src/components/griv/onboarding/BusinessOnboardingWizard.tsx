import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/griv/Logo";
import { useAccountSession } from "@/lib/account/auth";
import { setActiveAccountBusinessId } from "@/lib/account/workspace";
import {
  commitOnboardingState,
  createBusinessFromOnboarding,
  getActivityOption,
  getAuthorizedOrganizations,
  getOnboardingState,
  getOrCreateActiveDraft,
  ONBOARDING_STEPS,
  saveOnboardingDraft,
  setupStepBlocker,
  useOnboardingStore,
  type BusinessOnboardingDraft,
  type LocalOrganization,
} from "@/lib/onboarding";
import { GroupStep, NameStep, ReviewStep, WhatWhereStep } from "./SetupSteps";
import { SetupSummaryPanel, type SetupSummary } from "./SetupSummaryPanel";

const LAST_STEP = ONBOARDING_STEPS.length - 1;

function summarize(draft: BusinessOnboardingDraft, groups: LocalOrganization[]): SetupSummary {
  const item = (activity: BusinessOnboardingDraft["activities"][number], key: string, vip: boolean) => {
    const option = getActivityOption(activity);
    return { key, label: option.label, note: option.summary, vip };
  };
  const inGroup = draft.organizationChoiceMade && draft.organizationChoice !== "independent";
  return {
    businessName: draft.businessName,
    group: inGroup
      ? {
          name:
            draft.organizationChoice === "new"
              ? draft.newOrganizationName.trim()
              : (groups.find((g) => g.id === draft.existingOrganizationId)?.name ?? ""),
        }
      : null,
    places: draft.places.map((place) => ({
      id: place.id,
      name: place.name,
      items: draft.placements
        .filter((p) => p.placeId === place.id)
        .map((p) => item(p.activity, `${p.activity}:${place.id}`, p.vip)),
    })),
    unplaced: draft.activities
      .filter((a) => !draft.placements.some((p) => p.activity === a))
      .map((a) => item(a, a, false)),
  };
}

export function BusinessOnboardingWizard() {
  const navigate = useNavigate();
  const { data: session, isLoading: sessionLoading } = useAccountSession();
  const { state, hydrated } = useOnboardingStore();
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const user = session?.user ?? null;
  const activeDraft = user
    ? (state.drafts.find((d) => d.ownerUserId === user.id && d.status === "in_progress") ?? null)
    : null;

  useEffect(() => {
    if (!hydrated || !user || activeDraft) return;
    const current = getOnboardingState();
    const { state: nextState } = getOrCreateActiveDraft(current, user.id);
    if (nextState !== current) commitOnboardingState(nextState);
  }, [hydrated, user, activeDraft]);

  if (sessionLoading || !hydrated) {
    return (
      <div className="grid min-h-screen place-items-center bg-background text-sm text-muted-foreground">
        Loading your business setup…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <div className="px-8 py-7">
          <Link to="/">
            <Logo className="h-9" />
          </Link>
        </div>
        <div className="mx-auto flex max-w-lg flex-1 flex-col justify-center px-6 pb-20 text-center">
          <h1 className="text-3xl font-semibold tracking-tight">Sign in to set up your business</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Create your account and confirm your email first, so your setup is saved to you.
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
        Preparing your business setup…
      </div>
    );
  }

  const groups = getAuthorizedOrganizations(state, user.id);
  const groupIds = groups.map((g) => g.id);
  const blockerAt = (s: number) => setupStepBlocker(s, activeDraft, groupIds);
  // The furthest step the owner may be on: the first one that still needs an answer.
  const firstOpen = [0, 1, 2].find((s) => blockerAt(s) !== null) ?? LAST_STEP;
  const step = Math.max(0, Math.min(activeDraft.currentStep, firstOpen));
  const blocker = blockerAt(step);

  const patchDraft = (patch: Partial<BusinessOnboardingDraft>) => {
    setSubmitError("");
    const current = getOnboardingState();
    const { state: nextState } = saveOnboardingDraft(current, user.id, activeDraft.id, patch);
    commitOnboardingState(nextState);
  };

  const goToStep = (target: number) => {
    patchDraft({ currentStep: Math.max(0, Math.min(target, firstOpen)) });
    window.scrollTo({ top: 0 });
  };

  const create = async () => {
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

  const summary = summarize(activeDraft, groups);
  const name = activeDraft.businessName.trim();

  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[minmax(0,1fr)_21rem]">
      <main className="flex min-w-0 flex-col px-6 py-8 lg:min-h-screen lg:px-14 lg:py-10">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <Link to="/workspace" aria-label="Griv workspace">
            <Logo className="h-11" />
          </Link>
          <nav aria-label="Setup steps">
            <ol className="flex flex-wrap gap-1">
              {ONBOARDING_STEPS.map((label, i) => {
                const active = i === step;
                const reachable = i <= firstOpen;
                return (
                  <li key={label}>
                    <button
                      type="button"
                      disabled={!reachable}
                      aria-current={active ? "step" : undefined}
                      onClick={() => goToStep(i)}
                      className={`rounded-lg px-2.5 py-2 text-sm font-semibold transition-colors sm:px-3.5 ${
                        active
                          ? "bg-blackwood text-blackwood-foreground"
                          : reachable
                            ? "text-foreground hover:bg-cream"
                            : "cursor-not-allowed text-muted-foreground"
                      }`}
                    >
                      {label}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
        </div>

        <div key={step} className="mt-10 flex-1 animate-in fade-in duration-300">
          {step === 0 && <NameStep draft={activeDraft} onPatch={patchDraft} />}
          {step === 1 && <WhatWhereStep draft={activeDraft} onPatch={patchDraft} />}
          {step === 2 && (
            <GroupStep draft={activeDraft} onPatch={patchDraft} groups={groups} userId={user.id} />
          )}
          {step === 3 && (
            <ReviewStep draft={activeDraft} groupName={summary.group?.name || null} onChange={goToStep} />
          )}
          {submitError && (
            <p
              role="alert"
              className="mt-6 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
            >
              {submitError}
            </p>
          )}
        </div>

        <div className="mt-12 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 border-t pt-5">
          {step > 0 ? (
            <button
              type="button"
              onClick={() => goToStep(step - 1)}
              className="text-sm font-semibold underline underline-offset-4 hover:text-primary"
            >
              Back
            </button>
          ) : (
            <Link
              to="/workspace"
              className="text-sm font-semibold underline underline-offset-4 hover:text-primary"
            >
              Finish later
            </Link>
          )}
          <div className="flex flex-wrap items-center justify-end gap-x-5 gap-y-2">
            {blocker && (
              <p className="text-right text-sm text-muted-foreground" aria-live="polite">
                {blocker}
              </p>
            )}
            {step < LAST_STEP ? (
              <button
                type="button"
                disabled={blocker !== null}
                onClick={() => goToStep(step + 1)}
                className="btn btn-primary h-12 min-w-32"
              >
                Continue
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void create()}
                className="btn btn-primary h-12 min-w-32"
              >
                {submitting ? "Creating…" : `Create ${name}`}
              </button>
            )}
          </div>
        </div>
      </main>
      <SetupSummaryPanel summary={summary} onChangePlace={() => goToStep(1)} />
    </div>
  );
}
