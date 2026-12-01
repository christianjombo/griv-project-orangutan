import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  GraduationCap,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { setPreferredMode, useAccountSession } from "@/lib/account/auth";
import { submitBusinessRegistration, useAccountWorkspace } from "@/lib/account/workspace";
import { templates, type Category } from "@/lib/sim/rebuild/model";
import {
  blankBusinessDraft,
  CAPABILITY_OPTIONS,
  dynamicRegistrationPlan,
  JURISDICTIONS,
  LEGAL_FORMS,
  suggestedExtraOperations,
  validateBusinessDetailsStep,
  validateBusinessLocationStep,
  type BusinessRegistrationDraft,
} from "@/lib/sim/rebuild/registration";
import { categoryIcons } from "./Overview";
import { Field } from "./Register";

function draftKey(userId: string) {
  return `griv:business-draft:${userId}`;
}

export function BusinessRegistration() {
  const navigate = useNavigate();
  const { data: session, isLoading: sessionLoading } = useAccountSession();
  const { businesses, refresh } = useAccountWorkspace();
  const user = session?.user ?? null;

  const [draft, setDraft] = useState<BusinessRegistrationDraft>(blankBusinessDraft);
  const [hydratedUserId, setHydratedUserId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!user || hydratedUserId === user.id) return;
    setHydratedUserId(user.id);
    try {
      const raw = sessionStorage.getItem(draftKey(user.id));
      if (raw) {
        const parsed = JSON.parse(raw) as BusinessRegistrationDraft;
        if (parsed && typeof parsed.step === "number" && parsed.category in templates) {
          setDraft(parsed);
        }
      }
    } catch {
      /* ignore corrupted draft */
    }
  }, [user, hydratedUserId]);

  const set = (patch: Partial<BusinessRegistrationDraft>) => {
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      if (user) {
        try {
          sessionStorage.setItem(draftKey(user.id), JSON.stringify(next));
        } catch {
          /* ignore */
        }
      }
      return next;
    });
  };

  if (sessionLoading) {
    return (
      <div className="grid min-h-screen place-items-center bg-card text-sm text-muted-foreground">
        Loading your Griv account…
      </div>
    );
  }

  if (!user) {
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
        <main className="mx-auto max-w-xl px-6 py-16">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
            JOURNEY B · BUSINESS REGISTRATION
          </p>
          <h1 className="mt-3 text-3xl font-semibold">Sign in to your Griv account first</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Business registration belongs to your authenticated Griv account so you never repeat
            personal sign-up when registering multiple businesses.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild>
              <Link to="/auth" search={{ mode: "signup", redirect: "/businesses/new" }}>
                Create a Griv account
                <ArrowRight />
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/auth" search={{ mode: "signin", redirect: "/businesses/new" }}>
                Sign in
              </Link>
            </Button>
          </div>
          <div className="mt-10 border-t pt-6 text-sm text-muted-foreground">
            <p className="flex items-center gap-2 font-medium text-foreground">
              <GraduationCap className="size-4" />
              Just exploring without an account?
            </p>
            <p className="mt-1 text-xs">
              Use Demo / Training to test fictional business setup in your browser without creating
              an account.
            </p>
            <Button variant="link" asChild className="mt-2 h-auto p-0 text-xs">
              <Link to="/explore">
                Open fictional Demo setup
                <ArrowRight />
              </Link>
            </Button>
          </div>
        </main>
      </div>
    );
  }

  const plan = dynamicRegistrationPlan({
    category: draft.category,
    legalForm: draft.legalForm,
    country: draft.country,
    intendedCategories: draft.extraOperations.map((o) => o.category),
    requestedCapabilities: draft.requestedCapabilities,
  });

  const headings = [
    "What kind of business?",
    "Business & legal information",
    "Location, operations & capabilities",
  ];
  const descriptions = [
    "Choose the primary category for this business. Registration questions adapt to your selection.",
    "Relevant legal, jurisdiction, and category requirements—without repeating your personal account details.",
    "Configure your first location, intended operations, and any optional capabilities to request.",
  ];

  const handleNext = async () => {
    setError("");
    if (draft.step === 0) {
      set({
        step: 1,
        primaryOperationName: draft.primaryOperationName || templates[draft.category].label,
      });
      return;
    }
    if (draft.step === 1) {
      const validation = validateBusinessDetailsStep(draft);
      if (validation) {
        setError(validation);
        return;
      }
      set({
        step: 2,
        primaryOperationName: draft.primaryOperationName || templates[draft.category].label,
      });
      return;
    }

    const locValidation = validateBusinessLocationStep(draft);
    if (locValidation) {
      setError(locValidation);
      return;
    }

    setSubmitting(true);
    try {
      const created = await submitBusinessRegistration(draft);
      try {
        sessionStorage.removeItem(draftKey(user.id));
      } catch {
        /* ignore */
      }
      setDraft(blankBusinessDraft());
      setPreferredMode("account");
      await refresh();
      await navigate({
        to: "/operations/$operationId",
        params: { operationId: created.first_operation_id },
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to register business.");
    } finally {
      setSubmitting(false);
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
          <Link to={businesses.length > 0 ? "/workspace" : "/account/welcome"}>
            <ArrowLeft />
            {businesses.length > 0 ? "Back to workspace" : "Account hub"}
          </Link>
        </Button>
      </header>

      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-10 md:grid-cols-[260px_1fr] md:gap-20 md:py-16">
        <aside>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">
            JOURNEY B · REGISTER A BUSINESS
          </p>
          <h1 className="mt-4 text-3xl font-semibold">
            {businesses.length > 0 ? "Add another business." : "Register your business."}
          </h1>

          <div className="mt-6 rounded-md border border-border bg-muted/40 p-3.5 text-xs">
            <p className="flex items-center gap-1.5 font-semibold text-foreground">
              <UserCheck className="size-3.5 text-primary" />
              Signed-in Griv account
            </p>
            <p className="mt-1 truncate font-medium">{session?.profile?.display_name || user.email}</p>
            <p className="truncate text-muted-foreground">{user.email}</p>
            <p className="mt-2 text-muted-foreground">
              Personal identity is already verified on your account—no need to re-enter it.
            </p>
          </div>

          <ol className="mt-8 space-y-6">
            {["Business category", "Business & legal details", "Location & operations"].map(
              (label, i) => (
                <li
                  key={label}
                  className={`flex items-center gap-3 text-sm ${i === draft.step ? "font-semibold text-foreground" : "text-muted-foreground"}`}
                >
                  <span
                    className={`grid size-7 place-items-center rounded-full border text-xs ${i <= draft.step ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}
                  >
                    {i < draft.step ? <Check className="size-3" /> : i + 1}
                  </span>
                  {label}
                </li>
              ),
            )}
          </ol>

          <div className="mt-8 border-t pt-5 text-xs leading-relaxed text-muted-foreground">
            Registration creates your business workspace record in Lovable Cloud. Legal verification,
            regulatory licensing, and financial services remain separate and inactive until reviewed.
          </div>
        </aside>

        <section className="max-w-2xl">
          <div className="mb-8 flex items-center justify-between text-xs text-muted-foreground">
            <span>STEP {draft.step + 1} OF 3</span>
            <span className="flex items-center gap-1 text-credit">
              <Check className="size-3" />
              Account draft saved
            </span>
          </div>

          <h2 className="text-3xl font-semibold">{headings[draft.step]}</h2>
          <p className="mb-7 mt-2 text-sm text-muted-foreground">{descriptions[draft.step]}</p>

          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              void handleNext();
            }}
          >
            {draft.step === 0 && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(Object.entries(templates) as [Category, (typeof templates)[Category]][]).map(
                  ([key, template]) => {
                    const Icon = categoryIcons[key];
                    return (
                      <Button
                        key={key}
                        type="button"
                        variant="outline"
                        aria-pressed={draft.category === key}
                        onClick={() =>
                          set({
                            category: key,
                            details: {},
                            primaryOperationName: template.label,
                            extraOperations: [],
                          })
                        }
                        className={`h-16 justify-start gap-3 whitespace-normal px-4 text-left ${draft.category === key ? "border-primary bg-cream text-foreground" : ""}`}
                      >
                        <Icon className="size-5 shrink-0 text-primary" />
                        <span className="flex-1">{template.label}</span>
                        {draft.category === key && <Check />}
                      </Button>
                    );
                  },
                )}
              </div>
            )}

            {draft.step === 1 && (
              <>
                <Field label="Business name">
                  <input
                    required
                    className="field"
                    value={draft.businessName}
                    onChange={(e) => set({ businessName: e.target.value })}
                  />
                </Field>
                <Field label="Organization / portfolio group (optional)">
                  <input
                    className="field"
                    placeholder="Leave blank for an independent business"
                    value={draft.organizationName}
                    onChange={(e) => set({ organizationName: e.target.value })}
                  />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Operating jurisdiction">
                    <select
                      className="field"
                      value={draft.country}
                      onChange={(e) => set({ country: e.target.value })}
                    >
                      {JURISDICTIONS.map((j) => (
                        <option key={j}>{j}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="City">
                    <input
                      required
                      className="field"
                      value={draft.city}
                      onChange={(e) => set({ city: e.target.value })}
                    />
                  </Field>
                </div>
                <Field label="Legal form">
                  <select
                    className="field"
                    value={draft.legalForm}
                    onChange={(e) => set({ legalForm: e.target.value })}
                  >
                    {LEGAL_FORMS.map((form) => (
                      <option key={form}>{form}</option>
                    ))}
                  </select>
                </Field>

                {plan.identifierLabel && (
                  <Field label={plan.identifierLabel}>
                    <input
                      required
                      className="field"
                      value={draft.registrationNumber}
                      onChange={(e) => set({ registrationNumber: e.target.value })}
                    />
                  </Field>
                )}

                {plan.categoryFields.map((field) => (
                  <Field key={field} label={field}>
                    <input
                      required
                      className="field"
                      value={draft.details[field] || ""}
                      onChange={(e) =>
                        set({ details: { ...draft.details, [field]: e.target.value } })
                      }
                    />
                  </Field>
                ))}

                <p className="text-xs text-muted-foreground">
                  Fields adapt to {templates[draft.category].label}, {draft.legalForm}, and{" "}
                  {draft.country}. Requirements shown are illustrative; completing registration does
                  not mean legal or regulatory approval.
                </p>
              </>
            )}

            {draft.step === 2 && (
              <>
                <div className="flex items-center gap-3 border-y py-4">
                  <Building2 className="size-5 text-primary" />
                  <div>
                    <p className="font-semibold">{draft.businessName}</p>
                    <p className="text-xs text-muted-foreground">
                      {templates[draft.category].label} · {draft.legalForm} · {draft.city},{" "}
                      {draft.country}
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="First location name">
                    <input
                      required
                      className="field"
                      value={draft.locationName}
                      onChange={(e) => set({ locationName: e.target.value })}
                      placeholder="e.g. Uyo flagship"
                    />
                  </Field>
                  <Field label="Location address">
                    <input
                      required
                      className="field"
                      value={draft.address}
                      onChange={(e) => set({ address: e.target.value })}
                    />
                  </Field>
                </div>

                <Field label={`Primary operation (${templates[draft.category].label})`}>
                  <input
                    required
                    className="field"
                    value={draft.primaryOperationName}
                    onChange={(e) => set({ primaryOperationName: e.target.value })}
                    placeholder={templates[draft.category].label}
                  />
                </Field>

                <div className="border-t pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium">Additional intended operations (optional)</span>
                    <div className="flex flex-wrap gap-1.5">
                      {suggestedExtraOperations(draft.category).map((cat) => (
                        <Button
                          key={cat}
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            set({
                              extraOperations: [
                                ...draft.extraOperations,
                                { name: templates[cat].label, category: cat },
                              ],
                            })
                          }
                        >
                          <Plus className="size-3" />
                          {templates[cat].label}
                        </Button>
                      ))}
                    </div>
                  </div>
                  {draft.extraOperations.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {draft.extraOperations.map((op, idx) => (
                        <div key={`${op.category}-${idx}`} className="flex items-center gap-2">
                          <input
                            className="field flex-1"
                            value={op.name}
                            onChange={(e) =>
                              set({
                                extraOperations: draft.extraOperations.map((item, j) =>
                                  j === idx ? { ...item, name: e.target.value } : item,
                                ),
                              })
                            }
                          />
                          <span className="text-xs text-muted-foreground">
                            {templates[op.category].label}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove ${op.name}`}
                            onClick={() =>
                              set({
                                extraOperations: draft.extraOperations.filter((_, j) => j !== idx),
                              })
                            }
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <fieldset className="border-t pt-4">
                  <legend className="text-sm font-medium">
                    Requested capabilities (optional — reviewed separately)
                  </legend>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {CAPABILITY_OPTIONS.map((cap) => {
                      const active = draft.requestedCapabilities.includes(cap.id);
                      return (
                        <label
                          key={cap.id}
                          className={`flex cursor-pointer items-start gap-2.5 rounded-md border p-3 text-xs ${active ? "border-primary bg-cream" : "border-border"}`}
                        >
                          <input
                            type="checkbox"
                            className="mt-0.5"
                            checked={active}
                            onChange={(e) =>
                              set({
                                requestedCapabilities: e.target.checked
                                  ? [...draft.requestedCapabilities, cap.id]
                                  : draft.requestedCapabilities.filter((c) => c !== cap.id),
                              })
                            }
                          />
                          <span>
                            <span className="block font-medium text-foreground">{cap.label}</span>
                            <span className="text-muted-foreground">{cap.summary}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                <div className="rounded-md border border-border bg-muted/40 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-foreground">
                    <ShieldCheck className="size-4 text-primary" />
                    Applicable verification requirements (Status: Information required)
                  </div>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                    {plan.verificationChecklist.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Submitting saves your business record as <strong>Information required</strong>.
                    No regulatory verification, credentials, or financial services are activated here.
                  </p>
                </div>
              </>
            )}

            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}

            <div className="flex items-center justify-between border-t pt-6">
              {draft.step > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => set({ step: (draft.step - 1) as 0 | 1 | 2 })}
                >
                  <ArrowLeft />
                  Back
                </Button>
              ) : (
                <span />
              )}
              <Button type="submit" size="lg" disabled={submitting}>
                {draft.step === 2
                  ? submitting
                    ? "Registering business…"
                    : "Register business & continue"
                  : "Continue"}
                <ArrowRight />
              </Button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}