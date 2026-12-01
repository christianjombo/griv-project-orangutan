import type { ReactNode } from "react";
import {
  BedDouble,
  Building2,
  Check,
  Globe,
  HeartHandshake,
  Landmark,
  MapPin,
  MoreHorizontal,
  Music2,
  Package,
  ShieldCheck,
  ShoppingBasket,
  Sparkles,
  User,
  Users,
  UtensilsCrossed,
  Wine,
  Briefcase,
  Wallet,
} from "lucide-react";
import { FieldGroup } from "@/components/griv/AuthLayout";
import type { Category } from "@/lib/sim/rebuild/model";
import {
  BUSINESS_ACTIVITIES,
  deriveRecommendedProducts,
  LEGAL_STRUCTURES,
  NIGERIAN_STATES,
  shouldShowRegisteredName,
  SUPPORTED_COUNTRIES,
  type BusinessOnboardingDraft,
  type LegalStructureType,
} from "@/lib/onboarding";

export function StepFrame({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-muted-foreground">{description}</p>
      <div className="mt-8 space-y-6">{children}</div>
    </div>
  );
}

const LEGAL_ICONS: Record<LegalStructureType, typeof User> = {
  individual: User,
  registered_business: Building2,
  limited_company: Landmark,
  partnership: Users,
  non_profit: HeartHandshake,
  other: MoreHorizontal,
};

export const ACTIVITY_ICONS: Record<Category, typeof ShoppingBasket> = {
  supermarket: ShoppingBasket,
  restaurant: UtensilsCrossed,
  bar: Wine,
  nightclub: Music2,
  hotel: BedDouble,
  shortlet: BedDouble,
  store: Globe,
  distribution: Package,
  services: Briefcase,
  pharmacy: ShieldCheck,
  processing: Wallet,
  property: Building2,
};

export function Step1Business({
  draft,
  errors,
  onPatch,
}: {
  draft: BusinessOnboardingDraft;
  errors: Record<string, string>;
  onPatch: (patch: Partial<BusinessOnboardingDraft>) => void;
}) {
  const showRegisteredName = shouldShowRegisteredName(draft);

  const selectLegalStructure = (next: LegalStructureType) => {
    if (next === "individual") {
      onPatch({
        legalStructure: "individual",
        registeredName: "",
        otherLegalStructure: "",
        otherRegistered: null,
      });
    } else if (next === "other") {
      onPatch({
        legalStructure: "other",
        otherRegistered: draft.legalStructure === "other" ? draft.otherRegistered : null,
      });
    } else {
      onPatch({
        legalStructure: next,
        otherLegalStructure: "",
        otherRegistered: null,
      });
    }
  };

  return (
    <StepFrame
      title="Let's get to know your business."
      description="This helps us set up Griv around the way your business works."
    >
      <div>
        <FieldGroup label="Business name">
          <input
            className="field"
            placeholder="e.g. Eni Stores"
            value={draft.businessName}
            onChange={(e) => onPatch({ businessName: e.target.value })}
            maxLength={120}
          />
        </FieldGroup>
        {errors["businessName"] && (
          <p role="alert" className="mt-1.5 text-xs text-destructive">
            {errors["businessName"]}
          </p>
        )}
      </div>

      <div>
        <span className="mb-2 block text-sm font-medium">Business legal structure</span>
        <div className="grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Business legal structure">
          {LEGAL_STRUCTURES.map((opt) => {
            const Icon = LEGAL_ICONS[opt.id];
            const selected = draft.legalStructure === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={selected}
                className="choice items-start"
                data-selected={selected}
                onClick={() => selectLegalStructure(opt.id)}
              >
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{opt.label}</span>
                  <span className="block text-xs text-muted-foreground">{opt.description}</span>
                </span>
              </button>
            );
          })}
        </div>
        {errors["legalStructure"] && (
          <p role="alert" className="mt-1.5 text-xs text-destructive">
            {errors["legalStructure"]}
          </p>
        )}
      </div>

      {draft.legalStructure === "individual" && (
        <div className="rounded-xl border border-border bg-cream px-4 py-3.5 text-sm text-foreground">
          You can create your business profile without a registered business name. Certain services
          may require additional verification later.
        </div>
      )}

      {draft.legalStructure === "other" && (
        <div className="space-y-4 rounded-xl border border-border bg-card p-4">
          <div>
            <FieldGroup label="Describe your business legal structure">
              <input
                className="field"
                placeholder="Enter your business legal structure"
                value={draft.otherLegalStructure}
                onChange={(e) => onPatch({ otherLegalStructure: e.target.value })}
                maxLength={120}
              />
            </FieldGroup>
            {errors["otherLegalStructure"] && (
              <p role="alert" className="mt-1.5 text-xs text-destructive">
                {errors["otherLegalStructure"]}
              </p>
            )}
          </div>
          <div>
            <span className="mb-2 block text-sm font-medium">
              Is this legal structure registered?
            </span>
            <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Is this legal structure registered?">
              {[
                { label: "Yes", value: true },
                { label: "No", value: false },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  role="radio"
                  aria-checked={draft.otherRegistered === opt.value}
                  className="choice justify-center py-2.5 text-sm font-medium"
                  data-selected={draft.otherRegistered === opt.value}
                  onClick={() =>
                    onPatch({
                      otherRegistered: opt.value,
                      ...(opt.value ? {} : { registeredName: "" }),
                    })
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {errors["otherRegistered"] && (
              <p role="alert" className="mt-1.5 text-xs text-destructive">
                {errors["otherRegistered"]}
              </p>
            )}
          </div>
        </div>
      )}

      {showRegisteredName && (
        <FieldGroup label="Registered name" hint="(if different, optional for now)">
          <input
            className="field"
            placeholder="Name on registration documents"
            value={draft.registeredName}
            onChange={(e) => onPatch({ registeredName: e.target.value })}
            maxLength={140}
          />
        </FieldGroup>
      )}

      <FieldGroup label="Describe your business (optional)">
        <textarea
          className="field h-24 py-3"
          placeholder="Tell us briefly what your business offers"
          value={draft.description}
          onChange={(e) => onPatch({ description: e.target.value })}
          maxLength={500}
        />
      </FieldGroup>

      <div>
        <FieldGroup label="Website (optional)">
          <input
            className="field"
            placeholder="https://"
            value={draft.website}
            onChange={(e) => onPatch({ website: e.target.value })}
            maxLength={200}
          />
        </FieldGroup>
        {errors["website"] && (
          <p role="alert" className="mt-1.5 text-xs text-destructive">
            {errors["website"]}
          </p>
        )}
      </div>
    </StepFrame>
  );
}

export function Step2Location({
  draft,
  errors,
  onPatch,
}: {
  draft: BusinessOnboardingDraft;
  errors: Record<string, string>;
  onPatch: (patch: Partial<BusinessOnboardingDraft>) => void;
}) {
  const isNigeria = draft.country === "Nigeria";

  return (
    <StepFrame
      title="Where is your business based?"
      description="We'll use this to configure locations and applicable requirements."
    >
      <div>
        <FieldGroup label="Country">
          <select
            className="field"
            value={draft.country}
            onChange={(e) =>
              onPatch({
                country: e.target.value,
                stateRegion: e.target.value === "Nigeria" && !NIGERIAN_STATES.includes(draft.stateRegion) ? "" : draft.stateRegion,
              })
            }
          >
            {SUPPORTED_COUNTRIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </FieldGroup>
        {errors["country"] && (
          <p role="alert" className="mt-1.5 text-xs text-destructive">
            {errors["country"]}
          </p>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <FieldGroup label="State / Region">
            {isNigeria ? (
              <select
                className="field"
                value={draft.stateRegion}
                onChange={(e) => onPatch({ stateRegion: e.target.value })}
              >
                <option value="">Select state</option>
                {NIGERIAN_STATES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            ) : (
              <input
                className="field"
                placeholder="State, province, or region"
                value={draft.stateRegion}
                onChange={(e) => onPatch({ stateRegion: e.target.value })}
                maxLength={80}
              />
            )}
          </FieldGroup>
          {errors["stateRegion"] && (
            <p role="alert" className="mt-1.5 text-xs text-destructive">
              {errors["stateRegion"]}
            </p>
          )}
        </div>

        <div>
          <FieldGroup label="City">
            <input
              className="field"
              placeholder="e.g. Uyo"
              value={draft.city}
              onChange={(e) => onPatch({ city: e.target.value })}
              maxLength={80}
            />
          </FieldGroup>
          {errors["city"] && (
            <p role="alert" className="mt-1.5 text-xs text-destructive">
              {errors["city"]}
            </p>
          )}
        </div>
      </div>

      <FieldGroup label="Business operating address">
        <textarea
          className="field h-24 py-3"
          placeholder="Street address and area"
          value={draft.address}
          onChange={(e) => onPatch({ address: e.target.value })}
          maxLength={240}
        />
      </FieldGroup>

      <div>
        <span className="mb-2 block text-sm font-medium">
          How many locations does your business operate?
        </span>
        <div className="grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="How many locations does your business operate?">
          {[
            {
              id: "single" as const,
              label: "One location for now",
              desc: "Start with one site and add more later",
            },
            {
              id: "multiple" as const,
              label: "Multiple locations or branches",
              desc: "Configure additional branches after creation",
            },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={draft.locationCount === opt.id}
              className="choice items-start"
              data-selected={draft.locationCount === opt.id}
              onClick={() => onPatch({ locationCount: opt.id })}
            >
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <span>
                <span className="block text-sm font-semibold">{opt.label}</span>
                <span className="block text-xs text-muted-foreground">{opt.desc}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-border bg-cream px-5 py-4">
        <p className="text-sm font-semibold">
          First location: {draft.city.trim() || "Your primary city"}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          You can add locations later without creating additional Businesses.
        </p>
      </div>
    </StepFrame>
  );
}

export function Step3Activities({
  draft,
  errors,
  onPatch,
}: {
  draft: BusinessOnboardingDraft;
  errors: Record<string, string>;
  onPatch: (patch: Partial<BusinessOnboardingDraft>) => void;
}) {
  const businessLabel = draft.businessName.trim() || "your business";
  const recommended = deriveRecommendedProducts(draft.activities);
  const hasBar = draft.activities.includes("bar");
  const showLocationRelation = draft.activities.length >= 2 || draft.locationCount === "multiple";

  const toggleActivity = (cat: Category) => {
    const exists = draft.activities.includes(cat);
    const next = exists
      ? draft.activities.filter((a) => a !== cat)
      : [...draft.activities, cat];
    onPatch({
      activities: next,
      ...(cat === "bar" && exists ? { hasVipSection: false } : {}),
    });
  };

  return (
    <StepFrame
      title={`What does ${businessLabel} do?`}
      description="Select all the activities you operate. We'll recommend the right Griv products."
    >
      <div>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {BUSINESS_ACTIVITIES.map((act) => {
            const Icon = ACTIVITY_ICONS[act.id];
            const selected = draft.activities.includes(act.id);
            return (
              <button
                key={act.id}
                type="button"
                aria-pressed={selected}
                className="choice items-start"
                data-selected={selected}
                onClick={() => toggleActivity(act.id)}
              >
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{act.label}</span>
                  <span className="block text-xs text-muted-foreground">{act.description}</span>
                  <span className="mt-1 inline-block text-[11px] font-medium text-primary">
                    {act.productLabel}
                  </span>
                </span>
                <span
                  className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded border ${
                    selected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-input"
                  }`}
                >
                  {selected && <Check className="h-3.5 w-3.5" />}
                </span>
              </button>
            );
          })}
        </div>
        {errors["activities"] && (
          <p role="alert" className="mt-2 text-xs text-destructive">
            {errors["activities"]}
          </p>
        )}
      </div>

      {showLocationRelation && (
        <div>
          <span className="mb-2 block text-sm font-medium">
            Are these activities at the same physical location?
          </span>
          <div className="grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Are these activities at the same physical location?">
            {[
              { label: "Yes, at the same location", value: true },
              { label: "No, different locations", value: false },
            ].map((opt) => (
              <button
                key={opt.label}
                type="button"
                role="radio"
                aria-checked={draft.activitiesCoLocated === opt.value}
                className="choice py-3 text-sm font-medium"
                data-selected={draft.activitiesCoLocated === opt.value}
                onClick={() => onPatch({ activitiesCoLocated: opt.value })}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {hasBar && (
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-card px-4 py-3.5">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 accent-primary"
            checked={draft.hasVipSection}
            onChange={(e) => onPatch({ hasVipSection: e.target.checked })}
          />
          <span>
            <span className="block text-sm font-medium">
              We also have a VIP section in our Bar &amp; Lounge
            </span>
            <span className="block text-xs text-muted-foreground">
              Proposes Bar &amp; Lounge → VIP Section (Zone), never a separate Business or Operation.
            </span>
          </span>
        </label>
      )}

      {draft.activities.length > 0 && (
        <div className="rounded-xl border border-primary/25 bg-cream p-5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="h-4 w-4 text-primary" />
            Your Griv recommendation
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {recommended.map((rec) => (
              <span
                key={rec.product}
                className="rounded-md bg-card px-3 py-1 text-xs font-semibold text-foreground shadow-xs"
              >
                {rec.productLabel}
              </span>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            {draft.activities.length} {draft.activities.length === 1 ? "activity" : "activities"} ·{" "}
            {recommended.length} unique Griv{" "}
            {recommended.length === 1 ? "product" : "products"} ·{" "}
            {draft.activitiesCoLocated
              ? `1 proposed first Location (${draft.city.trim() || "Primary"})`
              : "Location assignments required per operation"}
            {hasBar && draft.hasVipSection ? " · Bar & Lounge → VIP Section (Zone)" : ""}
          </p>
        </div>
      )}
    </StepFrame>
  );
}