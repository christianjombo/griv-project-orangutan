import { ShieldCheck, FileText, Clock3, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePlatform } from "@/lib/sim/rebuild/store";
import { canManage, templates } from "@/lib/sim/rebuild/model";
import { PageTitle, Restricted } from "./Shell";
export function Compliance() {
  const [state, update] = usePlatform();
  if (!canManage(state)) return <Restricted />;
  const business = state.businesses.find((b) => b.id === state.activeBusinessId);
  const operations = state.operations.filter((o) => o.businessId === state.activeBusinessId);
  const requests = state.features.filter((f) => f.businessId === state.activeBusinessId);
  return (
    <>
      <PageTitle
        eyebrow="COMPLIANCE & VERIFICATION"
        title="Confidence, at every level."
        description="Registration, operation eligibility and feature reviews stay distinct."
      />
      <section className="mb-8 flex gap-4 border-y py-6">
        <ShieldCheck className="size-8 shrink-0 text-primary" />
        <div>
          <h2 className="text-lg font-semibold">
            {business?.name} · {business?.verification}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {business?.country} · {business?.legalForm}. Illustrative requirements only;
            authoritative jurisdiction-specific verification is not connected.
          </p>
        </div>
      </section>
      <h2 className="mb-5 text-xl font-semibold">Review contexts</h2>
      <div className="space-y-5">
        <div className="border-b pb-5">
          <div className="flex flex-wrap justify-between gap-3">
            <div>
              <h3 className="font-semibold">Business identity</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Legal identity, authorized representatives and applicable registration evidence.
              </p>
            </div>
            <Button
              variant="outline"
              disabled={business?.verification === "Under review"}
              onClick={() =>
                update((s) => ({
                  ...s,
                  businesses: s.businesses.map((b) =>
                    b.id === s.activeBusinessId ? { ...b, verification: "Under review" } : b,
                  ),
                  notices: [
                    "Simulated business review submitted. No official verification has occurred.",
                    ...s.notices,
                  ],
                }))
              }
            >
              {business?.verification === "Under review"
                ? "Training review submitted"
                : "Submit training review"}
              <ArrowRight />
            </Button>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Evidence uploads and reviewer decisions are not connected. Do not submit real identity
            documents.
          </p>
        </div>
        {operations.map((op) => (
          <div key={op.id} className="flex items-start justify-between gap-3 border-b pb-5">
            <div>
              <h3 className="font-semibold">{op.name}</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                {["pharmacy", "processing"].includes(op.category)
                  ? "Professional, premises and regulated-activity review required before regulated capability activation."
                  : `Applicable ${templates[op.category].label.toLowerCase()} premises and activity requirements need jurisdiction-specific evaluation.`}
              </p>
            </div>
            <span className="shrink-0 rounded-md bg-muted px-2 py-1 text-xs">Not reviewed</span>
          </div>
        ))}
        {requests.map((r) => (
          <div key={r.feature} className="flex justify-between gap-3 border-b pb-5">
            <div>
              <h3 className="font-semibold">{r.feature} eligibility</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                A feature-specific review does not suspend unrelated operation setup.
              </p>
            </div>
            <span className="text-xs text-muted-foreground">{r.status}</span>
          </div>
        ))}
      </div>
      <p className="mt-6 text-xs text-muted-foreground">
        No official approvals, expiry dates or registration documents are fabricated. Renewal,
        evidence storage and authoritative review remain unavailable.
      </p>
    </>
  );
}
