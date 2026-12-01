import { useState } from "react";
import { Plus, Code2, ArrowRight, ShieldCheck, RotateCcw, X, Globe, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { usePlatform } from "@/lib/sim/rebuild/store";
import { requestScope, reviewSandboxScope, type ApiApplication } from "@/lib/sim/rebuild/model";
import { PageTitle, Restricted } from "./Shell";
import { Field } from "./Register";
const scopes = [
  "serve.orders.read",
  "serve.orders.create",
  "inventory.stock.read",
  "stay.reservations.read",
  "stay.reservations.create",
  "payments.payouts.create",
  "pharmacy.inventory.read",
  "pharmacy.dispensing.create",
];
export function Developer() {
  const [state, update] = usePlatform();
  const [dialog, setDialog] = useState<"app" | "scope" | "webhook" | null>(null);
  const [selected, setSelected] = useState("");
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState("");
  const [contact, setContact] = useState("");
  const [scope, setScope] = useState(scopes[0] || "serve.orders.read");
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  if (!["owner", "manager", "developer"].includes(state.role)) return <Restricted />;
  const apps = state.applications.filter((a) => a.businessId === state.activeBusinessId);
  const app = apps.find((a) => a.id === selected) || apps[0];
  const patch = (fn: (a: ApiApplication) => ApiApplication) => {
    if (!app) return;
    update((s) => ({
      ...s,
      applications: s.applications.map((a) => (a.id === app.id ? fn(a) : a)),
    }));
  };
  return (
    <>
      <PageTitle
        eyebrow="DEVELOPER PLATFORM"
        title="Build connections. Keep control."
        description="Capability-specific requests, explicit environments and least-privilege access."
        action={
          <Button
            onClick={() => {
              setDialog("app");
              setName("");
              setPurpose("");
              setContact("");
            }}
          >
            <Plus />
            Create API application
          </Button>
        }
      />
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4 border-y py-5">
        <div className="flex items-center gap-3">
          <Code2 className="size-5 text-primary" />
          <span className="font-medium">Integration environment</span>
          <select
            aria-label="Integration environment"
            className="rounded-md border bg-card px-3 py-2 text-sm"
            value={state.environment}
            onChange={(e) =>
              update((s) => ({
                ...s,
                environment: e.target.value as "sandbox" | "training" | "live",
              }))
            }
          >
            <option value="training">Training / Demo</option>
            <option value="sandbox">Sandbox / Test</option>
            <option value="live">Live eligibility (not active)</option>
          </select>
        </div>
        <span className="text-xs text-muted-foreground">No working credentials are issued</span>
      </div>
      {state.environment === "live" && (
        <div className="mb-6 border-l-2 border-primary bg-muted/50 p-4 text-sm">
          Production is unavailable. Live eligibility requires independent review, secure
          authorization and provider integration.
        </div>
      )}
      {apps.length === 0 ? (
        <section className="border-b py-14 text-center">
          <Code2 className="mx-auto mb-5 size-10 text-primary" />
          <h2 className="text-xl font-semibold">Your first integration starts here.</h2>
          <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">
            Register an application, explain its purpose and request each capability separately.
          </p>
          <Button className="mt-6" onClick={() => setDialog("app")}>
            <Plus />
            Create API application
          </Button>
        </section>
      ) : (
        <>
          <div className="mb-6 flex flex-wrap gap-2">
            {apps.map((a) => (
              <Button
                key={a.id}
                variant={a.id === app?.id ? "secondary" : "outline"}
                onClick={() => setSelected(a.id)}
              >
                {a.name}
              </Button>
            ))}
          </div>
          <section>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold">{app?.name}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{app?.purpose}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Technical contact: {app?.contact}
                </p>
              </div>
              <Button
                variant="outline"
                onClick={() => {
                  setDialog("scope");
                  setPurpose("");
                  setError("");
                }}
              >
                <Plus />
                Request capability
              </Button>
            </div>
            <div className="space-y-4">
              {app?.requests.map((r) => (
                <div
                  key={r.scope}
                  className="flex flex-wrap items-start justify-between gap-4 border-t py-4"
                >
                  <div className="min-w-0 flex-1">
                    <h3 className="break-all font-mono text-sm font-medium">{r.scope}</h3>
                    <p className="mt-2 text-sm text-muted-foreground">{r.purpose}</p>
                    <p
                      className={`mt-2 text-xs ${r.status === "Restricted" ? "text-destructive" : "text-muted-foreground"}`}
                    >
                      {r.status}
                      {r.scope.startsWith("pharmacy.")
                        ? " · Separate professional eligibility and data-authority review required"
                        : ""}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {r.status === "Under review" && !r.scope.startsWith("payments.") && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          patch((a) => ({
                            ...a,
                            requests: a.requests.map((p) =>
                              p.scope === r.scope ? reviewSandboxScope(p) : p,
                            ),
                          }))
                        }
                      >
                        Simulate sandbox review
                      </Button>
                    )}
                    {r.status !== "Revoked" && (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Revoke ${r.scope}`}
                        onClick={() =>
                          patch((a) => ({
                            ...a,
                            requests: a.requests.map((p) =>
                              p.scope === r.scope ? { ...p, status: "Revoked" } : p,
                            ),
                          }))
                        }
                      >
                        <X />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
              {!app?.requests.length && (
                <p className="border-t py-6 text-sm text-muted-foreground">
                  No scopes requested. Creating an application grants no access.
                </p>
              )}
            </div>
          </section>
          <section className="mt-7 border-t pt-6">
            <div className="flex flex-wrap justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">Live access & credentials</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Sandbox grants never authorize production access.
                </p>
              </div>
              <Button
                variant="outline"
                disabled={app?.liveRequested}
                onClick={() => patch((a) => ({ ...a, liveRequested: true }))}
              >
                {app?.liveRequested
                  ? "Live eligibility request pending"
                  : "Request Live eligibility"}
              </Button>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              Credential creation, rotation and expiry require a secure issuing service. No valid
              keys or secrets exist in this prototype.
            </p>
          </section>
          <section className="mt-7 border-t pt-6">
            <div className="flex justify-between">
              <h2 className="text-lg font-semibold">Sandbox webhooks</h2>
              <Button
                variant="outline"
                onClick={() => {
                  setDialog("webhook");
                  setUrl("");
                }}
              >
                <Plus />
                Add endpoint
              </Button>
            </div>
            {app?.webhooks.map((w) => (
              <div
                key={w.id}
                className="mt-4 flex items-center justify-between gap-3 border-t py-3"
              >
                <div className="min-w-0">
                  <p className="break-all text-sm">{w.url}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {w.event} · {w.active ? "Configured only — no deliveries" : "Disabled"}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove webhook ${w.url}`}
                  onClick={() =>
                    patch((a) => ({ ...a, webhooks: a.webhooks.filter((p) => p.id !== w.id) }))
                  }
                >
                  <X />
                </Button>
              </div>
            ))}
            <p className="mt-4 text-xs text-muted-foreground">
              No webhook secrets or delivery attempts are generated. Execution, retries and API
              usage logs are not connected.
            </p>
          </section>
        </>
      )}
      <Dialog
        open={dialog !== null}
        onOpenChange={(o) => {
          if (!o) setDialog(null);
        }}
      >
        <DialogContent>
          <DialogTitle>
            {dialog === "app"
              ? "Create API application"
              : dialog === "scope"
                ? "Request a capability"
                : "Add sandbox webhook"}
          </DialogTitle>
          <DialogDescription>
            {dialog === "scope"
              ? "Each request needs its own justification. No other scopes are granted."
              : "Configuration is stored in this browser’s isolated training dataset."}
          </DialogDescription>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              setError("");
              try {
                if (dialog === "app") {
                  if (!name.trim() || !purpose.trim() || !/\S+@\S+\.\S+/.test(contact))
                    throw new Error("Complete the name, purpose and technical contact.");
                  const id = crypto.randomUUID();
                  update((s) => ({
                    ...s,
                    applications: [
                      ...s.applications,
                      {
                        id,
                        businessId: s.activeBusinessId,
                        name,
                        purpose,
                        contact,
                        requests: [],
                        liveRequested: false,
                        webhooks: [],
                      },
                    ],
                  }));
                  setSelected(id);
                } else if (dialog === "scope") {
                  if (app?.requests.some((r) => r.scope === scope && r.status !== "Revoked"))
                    throw new Error("This capability already has an active request.");
                  const request = requestScope(scope, purpose);
                  patch((a) => ({
                    ...a,
                    requests: [...a.requests.filter((r) => r.scope !== scope), request],
                  }));
                } else {
                  const endpoint = new URL(url);
                  if (endpoint.protocol !== "https:")
                    throw new Error("Use a valid HTTPS endpoint.");
                  patch((a) => ({
                    ...a,
                    webhooks: [
                      ...a.webhooks,
                      { id: crypto.randomUUID(), url, event: "serve.order.created", active: true },
                    ],
                  }));
                }
                setDialog(null);
              } catch (e) {
                setError(e instanceof Error ? e.message : "Unable to save.");
              }
            }}
          >
            {dialog === "app" && (
              <>
                <Field label="Application name">
                  <input
                    required
                    className="field"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </Field>
                <Field label="Technical contact email">
                  <input
                    required
                    type="email"
                    className="field"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                  />
                </Field>
              </>
            )}
            {dialog === "scope" && (
              <>
                <Field label="Requested capability">
                  <select
                    className="field"
                    value={scope}
                    onChange={(e) => setScope(e.target.value)}
                  >
                    {scopes.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </Field>
                <p className="text-xs text-muted-foreground">
                  Context: {state.businesses.find((b) => b.id === state.activeBusinessId)?.name} ·
                  Sandbox only. Scope approval is not financial execution authority.
                </p>
              </>
            )}
            {dialog !== "webhook" ? (
              <Field
                label={
                  dialog === "app" ? "Application purpose" : "Justification & data-access authority"
                }
              >
                <textarea
                  required
                  className="field min-h-24"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                />
              </Field>
            ) : (
              <Field label="HTTPS endpoint URL">
                <input
                  required
                  type="url"
                  className="field"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
              </Field>
            )}
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit">
              {dialog === "scope" ? "Submit capability request" : "Save configuration"}
              <ArrowRight />
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
