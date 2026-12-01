import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Building2,
  MapPin,
  ShieldCheck,
  GraduationCap,
  Store,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePlatform } from "@/lib/sim/rebuild/store";
import { setPreferredMode } from "@/lib/account/auth";
import {
  createBusiness,
  registrationFields,
  templates,
  type Category,
  type Draft,
} from "@/lib/sim/rebuild/model";
import { categoryIcons } from "./Overview";
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-sm font-medium">
      <span className="mb-2 block">{label}</span>
      {children}
    </label>
  );
}
export function Register() {
  const [state, update] = usePlatform();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const draft = state.draft;
  const set = (patch: Partial<Draft>) => update((s) => ({ ...s, draft: { ...s.draft, ...patch } }));
  const headings = [
    "Fictional training profile",
    "What kind of business?",
    "Fictional business details",
    "First fictional location & operation",
  ];
  const next = () => {
    setError("");
    if (draft.step === 0 && (!draft.name.trim() || !/\S+@\S+\.\S+/.test(draft.email))) {
      setError("Enter your name and a valid email address.");
      return;
    }
    if (
      draft.step === 2 &&
      (!draft.businessName.trim() ||
        !draft.city.trim() ||
        registrationFields(draft.category, draft.legalForm, draft.country).some((field) =>
          field.includes("registration number")
            ? !draft.registrationNumber.trim()
            : !draft.details[field]?.trim(),
        ))
    ) {
      setError("Complete all business and category-specific fields.");
      return;
    }
    if (draft.step < 3) {
      set({ step: draft.step + 1 });
      return;
    }
    try {
      const id = `business_${crypto.randomUUID()}`;
      update((s) => createBusiness(s, s.draft, id));
      setPreferredMode("demo");
      void navigate({ to: "/operations/$operationId", params: { operationId: `${id}_operation` } });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to create business.");
    }
  };
  return (
    <div className="min-h-screen bg-card">
      <header className="flex items-center justify-between border-b bg-blackwood px-6 py-5 text-blackwood-foreground">
        <Link to="/">
          <img src="/brand/primary.transparent.logo.png" alt="Griv" className="w-24" />
        </Link>
        <div className="flex items-center gap-2">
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
          <Button
            variant="ghost"
            asChild
            className="text-blackwood-foreground hover:bg-blackwood-foreground/10 hover:text-blackwood-foreground"
          >
            <Link to="/workspace" onClick={() => setPreferredMode("demo")}>
              Demo workspace
            </Link>
          </Button>
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-10 md:grid-cols-[260px_1fr] md:gap-20 md:py-16">
        <aside>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">
            JOURNEY C · EXPLORE GRIV (DEMO)
          </p>
          <h1 className="mt-4 text-3xl font-semibold">
            Explore Griv with
            <br />
            fictional data.
          </h1>
          <ol className="mt-10 space-y-6">
            {[
              "Fictional profile",
              "Business category",
              "Fictional business info",
              "Location & operation",
            ].map((label, i) => (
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
            ))}
          </ol>
          <div className="mt-10 border-t pt-5">
            <div className="flex items-center gap-2 text-sm font-medium">
              <GraduationCap className="size-4" />
              Demo / Training only
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              No real Griv account, credentials, verified legal entity, or financial service is
              created here. Everything stays isolated in this browser.
            </p>
            <Button variant="link" asChild className="mt-2 h-auto p-0 text-xs">
              <Link to="/auth" search={{ mode: "signup" }}>
                Create a real Griv account instead
                <ArrowRight />
              </Link>
            </Button>
          </div>
        </aside>
        <section className="max-w-2xl">
          <div className="mb-8 flex items-center justify-between text-xs text-muted-foreground">
            <span>STEP {draft.step + 1} OF 4</span>
            <span className="flex items-center gap-1 text-credit">
              <Check className="size-3" />
              Draft saved on this device
            </span>
          </div>
          <h2 className="text-3xl font-semibold">{headings[draft.step]}</h2>
          <p className="mb-7 mt-2 text-sm text-muted-foreground">
            {
              [
                "Enter a fictional name and email to explore the Demo/Training workspace. No real account is created.",
                "Choose the category that best describes your first operation.",
                "Relevant questions, without the unnecessary paperwork.",
                "Your fictional business stays isolated in browser Demo/Training storage.",
              ][draft.step]
            }
          </p>
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              next();
            }}
          >
            {draft.step === 0 && (
              <>
                <Field label="Your name">
                  <input
                    required
                    className="field"
                    autoComplete="name"
                    value={draft.name}
                    onChange={(e) => set({ name: e.target.value })}
                  />
                </Field>
                <Field label="Email">
                  <input
                    required
                    type="email"
                    className="field"
                    autoComplete="email"
                    value={draft.email}
                    onChange={(e) => set({ email: e.target.value })}
                  />
                </Field>
                <div className="border-l-2 border-primary bg-muted/50 p-4 text-sm">
                  Training identity only. Existing production accounts and records remain untouched.
                </div>
              </>
            )}
            {draft.step === 1 && (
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
                        onClick={() => set({ category: key, details: {} })}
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
            {draft.step === 2 && (
              <>
                <Field label="Business name">
                  <input
                    required
                    className="field"
                    value={draft.businessName}
                    onChange={(e) => set({ businessName: e.target.value })}
                  />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Operating jurisdiction">
                    <select
                      className="field"
                      value={draft.country}
                      onChange={(e) => set({ country: e.target.value })}
                    >
                      <option>Nigeria</option>
                      <option>Ghana</option>
                      <option>Kenya</option>
                      <option>Other jurisdiction</option>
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
                    <option>Sole proprietor</option>
                    <option>Registered company</option>
                    <option>Partnership</option>
                    <option>Other legal form</option>
                  </select>
                </Field>
                {registrationFields(draft.category, draft.legalForm, draft.country).map((field) => (
                  <Field key={field} label={field}>
                    <input
                      required
                      className="field"
                      value={
                        field.includes("registration number")
                          ? draft.registrationNumber
                          : draft.details[field] || ""
                      }
                      onChange={(e) =>
                        field.includes("registration number")
                          ? set({ registrationNumber: e.target.value })
                          : set({ details: { ...draft.details, [field]: e.target.value } })
                      }
                    />
                  </Field>
                ))}
                <p className="text-xs text-muted-foreground">
                  Requirements shown are illustrative. Applicable legal and professional
                  requirements need jurisdiction-specific review; completing registration does not
                  mean approval.
                </p>
              </>
            )}
            {draft.step === 3 && (
              <>
                <div className="flex items-center gap-3 border-y py-4">
                  <Building2 className="size-5 text-primary" />
                  <div>
                    <p className="font-semibold">{draft.businessName}</p>
                    <p className="text-xs text-muted-foreground">
                      {templates[draft.category].label} · {draft.city}, {draft.country}
                    </p>
                  </div>
                </div>
                <Field label="Location name">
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
                <Field label="Operation name">
                  <input
                    required
                    className="field"
                    value={draft.operationName}
                    onChange={(e) => set({ operationName: e.target.value })}
                    placeholder={templates[draft.category].label}
                  />
                </Field>
                <div className="flex gap-3 bg-success/30 p-4">
                  <ShieldCheck className="size-5 shrink-0 text-success-foreground" />
                  <p className="text-sm">
                    Business registration and operation setup are separate. Your next step is{" "}
                    {templates[draft.category].label.toLowerCase()} setup.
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
                <Button type="button" variant="ghost" onClick={() => set({ step: draft.step - 1 })}>
                  <ArrowLeft />
                  Back
                </Button>
              ) : (
                <span />
              )}
              <Button type="submit" size="lg">
                {draft.step === 3 ? "Create fictional business" : "Continue"}
                <ArrowRight />
              </Button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
