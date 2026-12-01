import { useState } from "react";
import { Search, ArrowRight, Wallet, Code2, Package, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { CAPABILITY_OPTIONS } from "@/lib/sim/rebuild/registration";
import {
  updateAccountBusinessCapabilities,
  useAccountWorkspace,
} from "@/lib/account/workspace";
import { PageTitle, Restricted } from "./Shell";

const capabilityIcons = {
  "Bulk Payouts": Wallet,
  "API Access": Code2,
  "Shared Inventory": Package,
  "Workforce Management": Users,
} as const;

export function Features() {
  const account = useAccountWorkspace();
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (!account.canManageBusiness || !account.activeBusiness) return <Restricted />;

  const biz = account.activeBusiness;
  const opCategories = account.operations
    .filter((o) => o.business_id === biz.id)
    .map((o) => o.category);
  const selected = CAPABILITY_OPTIONS.find((c) => c.id === selectedId);
  const isRequested = Boolean(selectedId && biz.requested_capabilities.includes(selectedId));

  const toggleCapability = async (capabilityId: string, enable: boolean) => {
    setError("");
    setSaving(true);
    try {
      const next = enable
        ? Array.from(new Set([...biz.requested_capabilities, capabilityId]))
        : biz.requested_capabilities.filter((c) => c !== capabilityId);
      await updateAccountBusinessCapabilities(biz, opCategories, next);
      await account.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update capability request.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageTitle
        eyebrow="BUSINESS FEATURES"
        title="More possibilities for your business."
        description="Request shared capabilities for this business. Activation requires separate eligibility review."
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
        {CAPABILITY_OPTIONS.filter((c) =>
          c.label.toLowerCase().includes(query.toLowerCase()),
        ).map((c) => {
          const Icon = capabilityIcons[c.id as keyof typeof capabilityIcons] ?? Package;
          const requested = biz.requested_capabilities.includes(c.id);
          return (
            <div key={c.id} className="flex flex-col rounded-lg border p-6">
              <div className="mb-5 flex items-center justify-between">
                <span className="grid size-11 place-items-center rounded-lg bg-success/40 text-success-foreground">
                  <Icon className="size-5" />
                </span>
                <span className="text-xs text-muted-foreground">
                  {requested ? "Requested · Review required" : "Available to request"}
                </span>
              </div>
              <h2 className="text-xl font-semibold">{c.label}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{c.summary}</p>
              <div className="mt-6 flex items-center justify-between border-t pt-4">
                <span className="text-xs text-muted-foreground">Separate eligibility review</span>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setError("");
                    setSelectedId(c.id);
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
        Requesting a feature records your interest on your business record and updates your
        verification checklist. It does not grant employee permissions, API scopes, or live
        financial execution.
      </p>
      <Dialog
        open={selectedId !== null}
        onOpenChange={(o) => {
          if (!o) setSelectedId(null);
        }}
      >
        <DialogContent>
          <DialogTitle>{selected?.label}</DialogTitle>
          <DialogDescription>{selected?.summary}</DialogDescription>
          <div className="border-y py-4">
            <h3 className="text-sm font-semibold">Eligibility & review requirement</h3>
            <p className="mt-2 text-sm text-muted-foreground">{selected?.verificationNote}</p>
            <p className="mt-3 text-xs text-muted-foreground">
              Automated activation and live financial execution are not connected yet. Requests
              remain pending review.
            </p>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {selected && (
            <div className="flex flex-wrap gap-2">
              {isRequested ? (
                <Button
                  variant="outline"
                  disabled={saving}
                  onClick={() => void toggleCapability(selected.id, false)}
                >
                  {saving ? "Updating…" : "Withdraw request"}
                </Button>
              ) : (
                <Button
                  disabled={saving}
                  onClick={() => void toggleCapability(selected.id, true)}
                >
                  {saving ? "Saving…" : "Request capability"}
                  <ArrowRight />
                </Button>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
