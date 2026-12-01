import { ShieldCheck } from "lucide-react";
import { templates } from "@/lib/sim/rebuild/model";
import { useAccountWorkspace } from "@/lib/account/workspace";
import { PageTitle, Restricted } from "./Shell";

export function Compliance() {
  const account = useAccountWorkspace();
  if (!account.canManageBusiness || !account.activeBusiness) return <Restricted />;

  const biz = account.activeBusiness;
  const operations = account.operations.filter((o) => o.business_id === biz.id);

  return (
    <>
      <PageTitle
        eyebrow="COMPLIANCE & VERIFICATION"
        title="Confidence, at every level."
        description="Business registration, operation eligibility, and capability reviews stay distinct."
      />
      <section className="mb-8 flex gap-4 border-y py-6">
        <ShieldCheck className="size-8 shrink-0 text-primary" />
        <div>
          <h2 className="text-lg font-semibold">
            {biz.name} · {biz.verification_status}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {biz.country} · {biz.legal_form}
            {biz.is_registered && biz.registered_name ? ` · Registered as ${biz.registered_name}` : ""}
            {biz.registration_number ? ` · Ref: ${biz.registration_number}` : ""}. Completing
            business registration never automatically verifies your legal entity.
          </p>
        </div>
      </section>
      <h2 className="mb-5 text-xl font-semibold">Verification checklist</h2>
      <div className="mb-8 space-y-3 border-b pb-6">
        {biz.verification_requirements.map((item) => (
          <div key={item} className="flex items-start justify-between gap-4 border-t py-3 text-sm">
            <span>{item}</span>
            <span className="shrink-0 rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
              {biz.verification_status}
            </span>
          </div>
        ))}
      </div>
      <h2 className="mb-5 text-xl font-semibold">Operation eligibility contexts</h2>
      <div className="space-y-5">
        {operations.map((op) => (
          <div key={op.id} className="flex items-start justify-between gap-3 border-b pb-5">
            <div>
              <h3 className="font-semibold">{op.name}</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                {["pharmacy", "processing"].includes(op.category)
                  ? "Professional, premises, and regulated-activity review required before regulated capability activation."
                  : `Applicable ${templates[op.category].label.toLowerCase()} premises and operating requirements need jurisdiction-specific review.`}
              </p>
            </div>
            <span className="shrink-0 rounded-md bg-muted px-2 py-1 text-xs">Not reviewed</span>
          </div>
        ))}
        {biz.requested_capabilities.map((cap) => (
          <div key={cap} className="flex items-start justify-between gap-3 border-b pb-5">
            <div>
              <h3 className="font-semibold">{cap} eligibility</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Capability review is independent and does not block unrelated operation setup.
              </p>
            </div>
            <span className="shrink-0 rounded-md bg-muted px-2 py-1 text-xs">Pending review</span>
          </div>
        ))}
      </div>
      <p className="mt-6 text-xs text-muted-foreground">
        Document evidence uploads and authoritative compliance review workflows are not connected
        yet. No official approvals or regulatory clearances are granted here.
      </p>
    </>
  );
}
