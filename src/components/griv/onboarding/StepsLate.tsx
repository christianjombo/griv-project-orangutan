import {
  AlertCircle,
  Building2,
  Check,
  CreditCard,
  FolderTree,
  Info,
  Layers,
  MapPin,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { FieldGroup } from "@/components/griv/AuthLayout";
import {
  ADDITIONAL_CAPABILITIES,
  buildProposedHierarchy,
  deriveRecommendedProducts,
  getActivityOption,
  OUTGOING_PAYMENT_OPTIONS,
  RECEIVING_PAYMENT_OPTIONS,
  sanitizeDraftForPayload,
  type AdditionalCapabilityId,
  type BusinessOnboardingDraft,
  type LocalOrganization,
  type OutgoingPaymentMethod,
  type ReceivingPaymentMethod,
} from "@/lib/onboarding";
import { ACTIVITY_ICONS, StepFrame } from "./StepsEarly";

export function Step4Money({
  draft,
  errors,
  onPatch,
}: {
  draft: BusinessOnboardingDraft;
  errors: Record<string, string>;
  onPatch: (patch: Partial<BusinessOnboardingDraft>) => void;
}) {
  const toggleReceiving = (m: ReceivingPaymentMethod) => {
    const next = draft.receivingPayments.includes(m)
      ? draft.receivingPayments.filter((x) => x !== m)
      : [...draft.receivingPayments, m];
    onPatch({ receivingPayments: next });
  };

  const toggleOutgoing = (m: OutgoingPaymentMethod) => {
    const exists = draft.outgoingPayments.includes(m);
    const next = exists
      ? draft.outgoingPayments.filter((x) => x !== m)
      : [...draft.outgoingPayments, m];
    onPatch({
      outgoingPayments: next,
      ...(m === "Other" && exists ? { outgoingPaymentOther: "" } : {}),
    });
  };

  return (
    <StepFrame
      title="How does money move in your business?"
      description="Tell us the payment capabilities you'd like. You can configure the details later."
    >
      <div>
        <h2 className="mb-2.5 text-sm font-semibold">
          How do you want your customers to pay you?
        </h2>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {RECEIVING_PAYMENT_OPTIONS.map((opt) => {
            const selected = draft.receivingPayments.includes(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={selected}
                className="choice items-start"
                data-selected={selected}
                onClick={() => toggleReceiving(opt.id)}
              >
                <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{opt.id}</span>
                  <span className="block text-xs text-muted-foreground">{opt.description}</span>
                  {opt.note && (
                    <span className="mt-1 block text-[11px] text-muted-foreground">{opt.note}</span>
                  )}
                </span>
                <span
                  className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded border ${
                    selected ? "border-primary bg-primary text-primary-foreground" : "border-input"
                  }`}
                >
                  {selected && <Check className="h-3.5 w-3.5" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <h2 className="mb-2.5 text-sm font-semibold">How do you want to be able to pay others?</h2>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {OUTGOING_PAYMENT_OPTIONS.map((opt) => {
            const selected = draft.outgoingPayments.includes(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={selected}
                className="choice items-start"
                data-selected={selected}
                onClick={() => toggleOutgoing(opt.id)}
              >
                <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{opt.id}</span>
                  <span className="block text-xs text-muted-foreground">{opt.description}</span>
                </span>
                <span
                  className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded border ${
                    selected ? "border-primary bg-primary text-primary-foreground" : "border-input"
                  }`}
                >
                  {selected && <Check className="h-3.5 w-3.5" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {draft.outgoingPayments.includes("Other") && (
        <div>
          <FieldGroup label="Describe the other outgoing payment method">
            <input
              className="field"
              placeholder="e.g. Mobile money disbursement or cheque tracking"
              value={draft.outgoingPaymentOther}
              onChange={(e) => onPatch({ outgoingPaymentOther: e.target.value })}
              maxLength={160}
            />
          </FieldGroup>
          {errors["outgoingPaymentOther"] && (
            <p role="alert" className="mt-1.5 text-xs text-destructive">
              {errors["outgoingPaymentOther"]}
            </p>
          )}
        </div>
      )}

      <div className="flex items-start gap-3 rounded-xl border border-border bg-cream px-5 py-4">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <div>
          <p className="text-sm font-semibold">Payment activation comes later.</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Selecting a payment option expresses your preference. Restricted payment capabilities
            require their own setup and eligibility checks.
          </p>
        </div>
      </div>
    </StepFrame>
  );
}

export function Step5Needs({
  draft,
  onPatch,
}: {
  draft: BusinessOnboardingDraft;
  onPatch: (patch: Partial<BusinessOnboardingDraft>) => void;
}) {
  const recommended = deriveRecommendedProducts(draft.activities);

  const toggleCap = (id: AdditionalCapabilityId) => {
    const next = draft.additionalCapabilities.includes(id)
      ? draft.additionalCapabilities.filter((c) => c !== id)
      : [...draft.additionalCapabilities, id];
    onPatch({ additionalCapabilities: next });
  };

  return (
    <StepFrame
      title="Here's what Griv recommends."
      description="We've matched your activities to Griv products. Choose optional capabilities you're interested in."
    >
      <div>
        <p className="label-caps mb-3">Recommended operating products</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {recommended.map((rec) => {
            const FirstIcon = ACTIVITY_ICONS[rec.activities[0]!.id];
            return (
              <div
                key={rec.product}
                className="flex items-start gap-3.5 rounded-xl border border-primary/40 bg-card p-4"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-cream text-primary">
                  <FirstIcon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">{rec.productLabel}</h3>
                    <span className="rounded-full bg-success/50 px-2 py-0.5 text-[11px] font-medium text-success-foreground">
                      Recommended
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {rec.activities.length === 1 ? "Related activity: " : "Related activities: "}
                    <span className="text-foreground">
                      {rec.activities.map((a) => a.label).join(", ")}
                    </span>
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <p className="label-caps mb-3">Additional capabilities</p>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {ADDITIONAL_CAPABILITIES.map((cap) => {
            const selected = draft.additionalCapabilities.includes(cap.id);
            return (
              <button
                key={cap.id}
                type="button"
                aria-pressed={selected}
                className="choice items-start"
                data-selected={selected}
                onClick={() => toggleCap(cap.id)}
              >
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{cap.id}</span>
                  <span className="block text-xs text-muted-foreground">{cap.description}</span>
                  {cap.restricted && (
                    <span className="mt-1 block text-[11px] text-muted-foreground">
                      Separate eligibility &amp; approval required
                    </span>
                  )}
                </span>
                <span
                  className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded border ${
                    selected ? "border-primary bg-primary text-primary-foreground" : "border-input"
                  }`}
                >
                  {selected && <Check className="h-3.5 w-3.5" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="rounded-xl bg-highlight/60 px-4 py-3 text-xs text-highlight-foreground">
        Optional capabilities may need additional activation, pricing or approval.
      </p>
    </StepFrame>
  );
}

export function Step6Workspace({
  draft,
  errors,
  authorizedOrganizations,
  userId,
  onPatch,
}: {
  draft: BusinessOnboardingDraft;
  errors: Record<string, string>;
  authorizedOrganizations: LocalOrganization[];
  userId: string;
  onPatch: (patch: Partial<BusinessOnboardingDraft>) => void;
}) {
  const preview = buildProposedHierarchy(draft, authorizedOrganizations, userId);

  return (
    <StepFrame
      title="Let's organize your workspace."
      description="Here's how Griv proposes to structure your business."
    >
      <div className="space-y-3">
        <span className="block text-sm font-semibold">Is this business part of a group?</span>
        <div className="space-y-2" role="radiogroup" aria-label="Is this business part of a group?">
          {[
            { id: "independent" as const, label: "No, it's an independent business" },
            { id: "existing" as const, label: "Yes, it belongs to an existing Organization" },
            { id: "new" as const, label: "I'd like to create a new Organization" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={draft.organizationChoice === opt.id}
              className="choice w-full py-3 text-sm font-medium"
              data-selected={draft.organizationChoice === opt.id}
              onClick={() =>
                onPatch({
                  organizationChoice: opt.id,
                  ...(opt.id !== "existing" ? { existingOrganizationId: "" } : {}),
                  ...(opt.id !== "new" ? { newOrganizationName: "" } : {}),
                })
              }
            >
              <span
                className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border ${
                  draft.organizationChoice === opt.id ? "border-primary bg-primary" : "border-input"
                }`}
              >
                {draft.organizationChoice === opt.id && (
                  <span className="h-1.5 w-1.5 rounded-full bg-primary-foreground" />
                )}
              </span>
              {opt.label}
            </button>
          ))}
        </div>

        {draft.organizationChoice === "existing" && (
          <div className="rounded-xl border border-border bg-card p-4">
            {authorizedOrganizations.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                You don&apos;t belong to any authorized Organizations yet. Choose &ldquo;No,
                it&apos;s an independent business&rdquo; or create a new Organization. Entering an
                Organization name directly is not permitted without authorization.
              </p>
            ) : (
              <FieldGroup label="Authorized Organization">
                <select
                  className="field"
                  value={draft.existingOrganizationId}
                  onChange={(e) => onPatch({ existingOrganizationId: e.target.value })}
                >
                  <option value="">Select an Organization</option>
                  {authorizedOrganizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
                    </option>
                  ))}
                </select>
              </FieldGroup>
            )}
            {preview.organizationPendingApproval && (
              <p className="mt-2 text-xs text-warning-foreground">
                Association approval required: the Business will be created with its Organization
                association marked pending until an Organization administrator approves.
              </p>
            )}
            {errors["existingOrganizationId"] && (
              <p role="alert" className="mt-2 text-xs text-destructive">
                {errors["existingOrganizationId"]}
              </p>
            )}
          </div>
        )}

        {draft.organizationChoice === "new" && (
          <div className="rounded-xl border border-border bg-card p-4">
            <FieldGroup
              label="Organization name"
              hint="An Organization groups Businesses without merging financial records, stock ownership, or permissions."
            >
              <input
                className="field"
                placeholder="e.g. Eni Holdings"
                value={draft.newOrganizationName}
                onChange={(e) => onPatch({ newOrganizationName: e.target.value })}
                maxLength={120}
              />
            </FieldGroup>
            {errors["newOrganizationName"] && (
              <p role="alert" className="mt-1.5 text-xs text-destructive">
                {errors["newOrganizationName"]}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="panel p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <FolderTree className="h-4 w-4 text-primary" />
            Proposed operating structure
          </div>
          <span className="text-xs text-muted-foreground">
            1 Business · 1 Location · {preview.operations.length}{" "}
            {preview.operations.length === 1 ? "Operation" : "Operations"} ·{" "}
            {preview.recommendedProducts.length}{" "}
            {preview.recommendedProducts.length === 1 ? "Product" : "Products"}
            {preview.zoneCount > 0 ? ` · ${preview.zoneCount} VIP Zone` : ""}
          </span>
        </div>

        <div className="mt-4 space-y-2 text-sm">
          {preview.organizationLabel && (
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Layers className="h-3.5 w-3.5 text-primary" />
              <span>{preview.organizationLabel} (Organization)</span>
              {preview.organizationPendingApproval && (
                <span className="rounded bg-highlight/70 px-1.5 py-0.5 text-[10px] text-highlight-foreground">
                  Approval required
                </span>
              )}
            </div>
          )}
          <div className={preview.organizationLabel ? "ml-3 border-l pl-4" : ""}>
            <div className="flex items-center gap-2 font-semibold">
              <Building2 className="h-4 w-4 text-primary" />
              {preview.businessName} <span className="text-xs font-normal text-muted-foreground">(Business)</span>
            </div>
            <div className="ml-2 mt-2 border-l pl-4">
              <div className="flex items-center gap-2 font-medium">
                <MapPin className="h-3.5 w-3.5 text-primary" />
                {preview.firstLocationName}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  ({preview.multipleLocationsPlanned ? "First Location" : "Location"})
                </span>
              </div>
              <div className="ml-2 mt-2 space-y-2 border-l pl-4">
                {preview.operations.map((op) => (
                  <div key={op.category} className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{op.name}</span>
                      <span className="text-xs text-muted-foreground">(Operation)</span>
                      <span className="rounded bg-cream px-2 py-0.5 text-[11px] font-medium text-primary">
                        {op.productLabel}
                      </span>
                      {op.locationStatus === "assignment_required" && (
                        <span className="rounded bg-highlight/70 px-2 py-0.5 text-[11px] font-medium text-highlight-foreground">
                          Location assignment required
                        </span>
                      )}
                    </div>
                    {op.zones.map((z) => (
                      <div key={z} className="ml-4 flex items-center gap-2 text-xs text-muted-foreground">
                        <span>└─</span>
                        <span className="font-medium text-foreground">{z}</span>
                        <span>(Zone)</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {(preview.locationAssignmentPending || preview.multipleLocationsPlanned) && (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg bg-highlight/60 px-3.5 py-3 text-xs text-highlight-foreground">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {preview.locationAssignmentPending
                ? "Activities operate at different sites. Operations will be created with location assignments pending so no operation is attached to the wrong site."
                : "You can add additional branches after business creation without creating extra Businesses."}
            </span>
          </div>
        )}
      </div>

      <div>
        <span className="mb-2 block text-sm font-semibold">
          Which operation would you like to set up first?
        </span>
        <div className="grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Which operation would you like to set up first?">
          {draft.activities.map((cat) => {
            const opt = getActivityOption(cat);
            const selected = draft.firstOperationCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="radio"
                aria-checked={selected}
                className="choice py-3 text-sm font-medium"
                data-selected={selected}
                onClick={() => onPatch({ firstOperationCategory: cat })}
              >
                <span
                  className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border ${
                    selected ? "border-primary bg-primary" : "border-input"
                  }`}
                >
                  {selected && <span className="h-1.5 w-1.5 rounded-full bg-primary-foreground" />}
                </span>
                <span>
                  <span className="block font-semibold">{opt.label}</span>
                  <span className="block text-xs text-muted-foreground">{opt.productLabel}</span>
                </span>
              </button>
            );
          })}
        </div>
        {errors["firstOperationCategory"] && (
          <p role="alert" className="mt-1.5 text-xs text-destructive">
            {errors["firstOperationCategory"]}
          </p>
        )}
      </div>
    </StepFrame>
  );
}

export function Step7Review({
  draft,
  authorizedOrganizations,
  userId,
}: {
  draft: BusinessOnboardingDraft;
  authorizedOrganizations: LocalOrganization[];
  userId: string;
}) {
  const payload = sanitizeDraftForPayload(draft);
  const preview = buildProposedHierarchy(draft, authorizedOrganizations, userId);
  const firstOp = getActivityOption(payload.firstOperationCategory);

  const rows: { label: string; value: string }[] = [
    { label: "Business", value: payload.businessName },
    { label: "Legal structure", value: payload.legalStructureLabel },
    ...(payload.registered && payload.registeredName
      ? [{ label: "Registered name", value: payload.registeredName }]
      : []),
    {
      label: "Location",
      value: [
        `${payload.city}, ${payload.stateRegion}, ${payload.country}`,
        !payload.address ? "Operating address pending" : payload.address,
        payload.locationCount === "multiple" ? "Additional locations to be configured later" : null,
        !payload.activitiesCoLocated ? "Operation-to-location assignments required" : null,
      ]
        .filter(Boolean)
        .join(" · "),
    },
    {
      label: "Operations",
      value: `${payload.activities.length} (${payload.activities.map((a) => getActivityOption(a).label).join(", ")})`,
    },
    {
      label: "Griv products",
      value: `${preview.recommendedProducts.length} (${preview.recommendedProducts.map((p) => p.productLabel).join(", ")})`,
    },
    ...(payload.hasVipSection
      ? [{ label: "Zones", value: "VIP Section (under Bar & Lounge)" }]
      : []),
    {
      label: "How do you want your customers to pay you?",
      value: payload.receivingPayments.length
        ? payload.receivingPayments.join(", ")
        : "No receiving preferences selected yet",
    },
    {
      label: "How do you want to be able to pay others?",
      value: payload.outgoingPayments.length
        ? payload.outgoingPayments
            .map((m) =>
              m === "Other" && payload.outgoingPaymentOther
                ? `Other (${payload.outgoingPaymentOther})`
                : m,
            )
            .join(", ")
        : "No outgoing preferences selected yet",
    },
    {
      label: "Additional capabilities",
      value: payload.additionalCapabilities.length
        ? payload.additionalCapabilities.join(", ")
        : "None selected",
    },
    {
      label: "Organization",
      value:
        payload.organizationChoice === "independent"
          ? "Independent business"
          : payload.organizationChoice === "new"
            ? `Create new Organization: ${payload.newOrganizationName}`
            : `${preview.organizationLabel || "Existing Organization"}${preview.organizationPendingApproval ? " (Association approval pending)" : ""}`,
    },
    { label: "First operation", value: firstOp.label },
  ];

  return (
    <StepFrame
      title={`Ready to create ${payload.businessName || "your business"}?`}
      description="Review your proposed business configuration."
    >
      <dl className="panel divide-y">
        {rows.map((row) => (
          <div key={row.label} className="grid gap-1 px-5 py-3.5 sm:grid-cols-[200px_1fr] sm:gap-4">
            <dt className="text-xs font-medium text-muted-foreground">{row.label}</dt>
            <dd className="text-sm font-medium text-foreground">{row.value}</dd>
          </div>
        ))}
      </dl>

      <div className="flex items-start gap-3 rounded-xl border border-border bg-cream px-5 py-4">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <div>
          <p className="text-sm font-semibold">What happens after creation?</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Set up each operation independently, including catalog, pricing, inventory, staff,
            stations and payment configuration. Verification and restricted feature approvals remain
            separate.
          </p>
        </div>
      </div>
    </StepFrame>
  );
}