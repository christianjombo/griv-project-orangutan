import { useState } from "react";
import {
  Search,
  ArrowRight,
  Check,
  ShieldCheck,
  Layers3,
  Wallet,
  Code2,
  Package,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { usePlatform } from "@/lib/sim/rebuild/store";
import { canManage } from "@/lib/sim/rebuild/model";
import { PageTitle, Restricted } from "./Shell";
import { Field } from "./Register";
const catalog = [
  {
    name: "Bulk Payouts",
    icon: Wallet,
    description: "Prepare team and supplier payout batches with independent approval.",
    requirement: "Business identity, funding eligibility and approval policy review",
  },
  {
    name: "API Access",
    icon: Code2,
    description: "Connect external systems through individually reviewed capability scopes.",
    requirement: "Integration purpose, data authority and scope review",
  },
  {
    name: "Shared Inventory",
    icon: Package,
    description: "Coordinate stock infrastructure across authorized operations.",
    requirement: "Stock ownership, location configuration and team assignments",
  },
  {
    name: "Workforce Management",
    icon: Users,
    description: "Organize staff assignments across your locations and operations.",
    requirement: "Employee records and operation-scoped permission policy",
  },
];
export function Features() {
  const [state, update] = usePlatform();
  const [query, setQuery] = useState("");
  const [feature, setFeature] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  if (!canManage(state)) return <Restricted />;
  const item = catalog.find((c) => c.name === feature);
  const request = state.features.find(
    (f) => f.businessId === state.activeBusinessId && f.feature === feature,
  );
  return (
    <>
      <PageTitle
        eyebrow="BUSINESS FEATURES"
        title="More possibilities for your business."
        description="Explore shared capabilities. Request only what your business needs."
      />
      <div className="mb-6 flex max-w-md items-center gap-3 rounded-md border px-3">
        <Search className="size-4 text-muted-foreground" />
        <input
          className="h-11 w-full bg-transparent text-sm outline-none"
          aria-label="Search features"
          placeholder="Search business features"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        {catalog
          .filter((c) => c.name.toLowerCase().includes(query.toLowerCase()))
          .map((c) => {
            const r = state.features.find(
              (f) => f.businessId === state.activeBusinessId && f.feature === c.name,
            );
            return (
              <div key={c.name} className="flex flex-col rounded-lg border p-6">
                <div className="mb-5 flex items-center justify-between">
                  <span className="grid size-11 place-items-center rounded-lg bg-success/40 text-success-foreground">
                    <c.icon className="size-5" />
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {r?.status || "Available to request"}
                  </span>
                </div>
                <h2 className="text-xl font-semibold">{c.name}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{c.description}</p>
                <div className="mt-6 flex items-center justify-between border-t pt-4">
                  <span className="text-xs text-muted-foreground">Pricing not configured</span>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setFeature(c.name);
                      setChecked(false);
                    }}
                  >
                    View feature
                    <ArrowRight />
                  </Button>
                </div>
              </div>
            );
          })}
      </div>
      <p className="mt-7 text-xs text-muted-foreground">
        Feature activation does not grant employee permissions, API scopes or production financial
        access.
      </p>
      <Dialog
        open={feature !== null}
        onOpenChange={(o) => {
          if (!o) setFeature(null);
        }}
      >
        <DialogContent>
          <DialogTitle>{feature}</DialogTitle>
          <DialogDescription>{item?.description}</DialogDescription>
          <div className="border-y py-4">
            <h3 className="text-sm font-semibold">Activation requirements</h3>
            <p className="mt-2 text-sm text-muted-foreground">{item?.requirement}</p>
            <p className="mt-3 text-xs text-muted-foreground">
              Simulation only. No verification provider or financial service is connected.
            </p>
          </div>
          {!request ? (
            <Button
              onClick={() =>
                update((s) => ({
                  ...s,
                  features: [
                    ...s.features,
                    {
                      businessId: s.activeBusinessId,
                      feature: feature || "",
                      status: "Requirements pending",
                      managerId: "",
                      approverId: "",
                    },
                  ],
                  notices: [`${feature} activation requested.`, ...s.notices],
                }))
              }
            >
              Request activation
              <ArrowRight />
            </Button>
          ) : (
            <>
              <p className="text-sm font-medium">Status: {request.status}</p>
              {request.status === "Requirements pending" && (
                <>
                  <label className="flex items-start gap-3 text-sm">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => setChecked(e.target.checked)}
                      className="mt-1"
                    />
                    I have reviewed the illustrative business and funding requirements.
                  </label>
                  <Button
                    disabled={!checked}
                    onClick={() =>
                      update((s) => ({
                        ...s,
                        features: s.features.map((f) =>
                          f === request ? { ...f, status: "Under review" } : f,
                        ),
                      }))
                    }
                  >
                    Submit training review request
                  </Button>
                </>
              )}
              {request.status === "Under review" && (
                <Button
                  variant="outline"
                  onClick={() =>
                    update((s) => ({
                      ...s,
                      features: s.features.map((f) =>
                        f === request ? { ...f, status: "Simulated ready" } : f,
                      ),
                    }))
                  }
                >
                  <Check />
                  Simulate eligibility review
                </Button>
              )}
              {request.status === "Simulated ready" && (
                <>
                  <p className="text-xs text-muted-foreground">
                    Training eligibility only. Independent Manager and Owner access must be
                    configured; execution remains unavailable.
                  </p>
                  <Field label="Batch creator / Manager">
                    <select
                      className="field"
                      value={request.managerId}
                      onChange={(e) =>
                        update((s) => ({
                          ...s,
                          features: s.features.map((f) =>
                            f === request
                              ? {
                                  ...f,
                                  managerId: e.target.value,
                                  approverId: f.approverId === e.target.value ? "" : f.approverId,
                                }
                              : f,
                          ),
                        }))
                      }
                    >
                      <option value="">Select active manager</option>
                      {state.assignments
                        .filter(
                          (a) =>
                            a.businessId === state.activeBusinessId &&
                            a.status === "Active" &&
                            a.role === "manager",
                        )
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                    </select>
                  </Field>
                  <Field label="Independent approver / Owner">
                    <select
                      className="field"
                      value={request.approverId}
                      onChange={(e) =>
                        update((s) => ({
                          ...s,
                          features: s.features.map((f) =>
                            f === request ? { ...f, approverId: e.target.value } : f,
                          ),
                        }))
                      }
                    >
                      <option value="">Select independent owner</option>
                      {state.assignments
                        .filter(
                          (a) =>
                            a.businessId === state.activeBusinessId &&
                            a.status === "Active" &&
                            a.role === "owner" &&
                            a.id !== request.managerId,
                        )
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                    </select>
                  </Field>
                  <p className="text-xs text-muted-foreground">
                    {request.managerId && request.approverId
                      ? "Training policy saved. No payout execution is available."
                      : "Two distinct active assignments are required."}
                  </p>
                </>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
