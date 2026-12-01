import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  MapPin,
  CircleCheck,
  Circle,
  Save,
  Settings2,
  Package,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePlatform } from "@/lib/sim/rebuild/store";
import { templates, setupReady, visibleOperations, canManage } from "@/lib/sim/rebuild/model";
import { useWorkspaceMode } from "@/lib/account/auth";
import { saveAccountOperationSetup, useAccountWorkspace } from "@/lib/account/workspace";
import { PRODUCT_LABELS } from "@/lib/hierarchy/model";
import { PageTitle, Restricted } from "./Shell";
import { Field } from "./Register";
import { categoryIcons } from "./Overview";
export function OperationWorkspace({ operationId }: { operationId: string }) {
  const [state, update] = usePlatform();
  const { mode, isAuthenticated } = useWorkspaceMode();
  const account = useAccountWorkspace();
  const isAccount = mode === "account" && isAuthenticated;
  const [task, setTask] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const [saved, setSaved] = useState(false);

  if (isAccount) {
    if (account.isLoading) {
      return <p className="py-12 text-sm text-muted-foreground">Loading operation…</p>;
    }
    const op = account.visibleOperations.find((o) => o.id === operationId);
    if (!op) return <Restricted />;
    const template = templates[op.category];
    const Icon = categoryIcons[op.category];
    const ready = template.tasks.every((t) => Boolean(op.setup[t]?.trim()));
    const location = account.locations.find((l) => l.id === op.location_id);
    const canEdit = account.canManageBusiness;
    return (
      <>
        <PageTitle
          eyebrow={`${PRODUCT_LABELS[template.product]} / ${location?.name ?? "Location"}`}
          title={op.name}
          description={`${template.label} · ${ready ? "Setup complete" : "Operation setup in progress"}`}
          action={
            <Button variant="outline" asChild>
              <Link to="/workspace">
                <ArrowRight />
                Business overview
              </Link>
            </Button>
          }
        />
        <section className="mb-8 flex flex-wrap items-center gap-5 border-y py-6">
          <span className="grid size-16 place-items-center rounded-lg bg-success/40 text-success-foreground">
            <Icon className="size-8" />
          </span>
          <div className="flex-1">
            <h2 className="text-xl font-semibold">
              {ready ? "Initial operation setup is saved." : "Configure your operation details."}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {template.tasks.filter((t) => op.setup[t]?.trim()).length} of {template.tasks.length}{" "}
              essential setup tasks complete
            </p>
          </div>
          <span className="rounded-md bg-highlight/60 px-3 py-2 text-xs font-medium">
            {ready ? "Setup complete" : "Setup required"}
          </span>
        </section>
        <div className="grid gap-10 xl:grid-cols-[1.1fr_1fr]">
          <section>
            <h2 className="mb-5 text-xl font-semibold">Operation setup</h2>
            {template.tasks.map((t, i) => (
              <div key={t} className="border-t py-5">
                <div className="flex items-center gap-3">
                  {op.setup[t]?.trim() ? (
                    <CircleCheck className="size-5 shrink-0 text-credit" />
                  ) : (
                    <Circle className="size-5 shrink-0 text-muted-foreground" />
                  )}
                  <div className="flex-1">
                    <h3 className="text-sm font-semibold">{t}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {op.setup[t]?.trim() ? "Saved to your account" : `Step ${i + 1} · Not configured`}
                    </p>
                  </div>
                  {canEdit && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setTask(t);
                        setValue(op.setup[t] || "");
                        setSaved(false);
                      }}
                    >
                      {op.setup[t] ? "Edit" : "Configure"}
                      <ArrowRight />
                    </Button>
                  )}
                </div>
                {task === t && (
                  <form
                    className="mt-5 space-y-4"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!value.trim()) return;
                      void saveAccountOperationSetup(op.id, { ...op.setup, [t]: value.trim() }).then(
                        async () => {
                          await account.refresh();
                          setTask(null);
                          setSaved(true);
                        },
                      );
                    }}
                  >
                    <Field label={t}>
                      <textarea
                        required
                        className="field min-h-28"
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                      />
                    </Field>
                    <div className="flex gap-2">
                      <Button type="submit">
                        <Save />
                        Save configuration
                      </Button>
                      <Button type="button" variant="ghost" onClick={() => setTask(null)}>
                        Cancel
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            ))}
            {saved && (
              <p role="status" className="mt-3 text-sm text-credit">
                Configuration saved to your Griv account.
              </p>
            )}
          </section>
          <section>
            <h2 className="mb-5 text-xl font-semibold">Operating context</h2>
            <div className="flex gap-3 border-t py-4">
              <MapPin className="size-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-semibold">{location?.name}</p>
                <p className="mt-1 text-xs text-muted-foreground">{location?.address}</p>
              </div>
            </div>
            <div className="border-t py-4">
              <h3 className="text-sm font-semibold">Assigned team</h3>
              {account.memberships
                .filter(
                  (m) =>
                    m.business_id === op.business_id &&
                    (m.role === "owner" || m.role === "manager" || m.operation_ids.includes(op.id)),
                )
                .map((m) => (
                  <p key={m.id} className="mt-3 flex items-center justify-between gap-3 text-sm">
                    {m.display_name}
                    <span className="text-xs capitalize text-muted-foreground">
                      {m.role} · {m.status}
                    </span>
                  </p>
                ))}
            </div>
          </section>
        </div>
      </>
    );
  }

  const op = visibleOperations(state).find((o) => o.id === operationId);
  if (!op) return <Restricted />;
  const template = templates[op.category];
  const Icon = categoryIcons[op.category];
  const ready = setupReady(op);
  const location = state.locations.find((l) => l.id === op.locationId);
  const canEdit = canManage(state);
  const topicLabels = template.tasks;
  return (
    <>
      <PageTitle
        eyebrow={`${PRODUCT_LABELS[template.product]} / ${location?.name}`}
        title={op.name}
        description={`${template.label} · ${ready ? "Configured for training" : "Operation setup in progress"}`}
        action={
          <Button variant="outline" asChild>
            <Link to="/workspace">
              <ArrowRight />
              Business overview
            </Link>
          </Button>
        }
      />
      <section className="mb-8 flex flex-wrap items-center gap-5 border-y py-6">
        <span className="grid size-16 place-items-center rounded-lg bg-success/40 text-success-foreground">
          <Icon className="size-8" />
        </span>
        <div className="flex-1">
          <h2 className="text-xl font-semibold">
            {ready ? "Your operation is ready for training." : "Let’s get your operation ready."}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {template.tasks.filter((t) => op.setup[t]?.trim()).length} of {template.tasks.length}{" "}
            essential setup tasks complete
          </p>
        </div>
        <span className="rounded-md bg-highlight/60 px-3 py-2 text-xs font-medium">
          {ready ? "Training ready" : "Setup required"}
        </span>
      </section>
      <div className="grid gap-10 xl:grid-cols-[1.1fr_1fr]">
        <section>
          <h2 className="mb-5 text-xl font-semibold">Operation setup</h2>
          {template.tasks.map((t, i) => (
            <div key={t} className="border-t py-5">
              <div className="flex items-center gap-3">
                {op.setup[t]?.trim() ? (
                  <CircleCheck className="size-5 shrink-0 text-credit" />
                ) : (
                  <Circle className="size-5 shrink-0 text-muted-foreground" />
                )}
                <div className="flex-1">
                  <h3 className="text-sm font-semibold">{t}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {op.setup[t]?.trim() ? "Configuration saved" : `Step ${i + 1} · Not configured`}
                  </p>
                </div>
                {canEdit && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setTask(t);
                      setValue(op.setup[t] || "");
                      setSaved(false);
                    }}
                  >
                    {op.setup[t] ? "Edit" : "Configure"}
                    <ArrowRight />
                  </Button>
                )}
              </div>
              {task === t && (
                <form
                  className="mt-5 space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!value.trim()) return;
                    update((s) => ({
                      ...s,
                      operations: s.operations.map((o) =>
                        o.id === op.id ? { ...o, setup: { ...o.setup, [t]: value.trim() } } : o,
                      ),
                      notices: [`${t} saved for ${op.name}.`, ...s.notices],
                    }));
                    setTask(null);
                    setSaved(true);
                  }}
                >
                  <Field label={t}>
                    <textarea
                      required
                      className="field min-h-28"
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                      placeholder={
                        t.includes("Menu") || t.includes("catalog")
                          ? "Item name, price and category — one per line"
                          : t.includes("Room") || t.includes("Accommodation")
                            ? "Room or unit name, room type and capacity — one per line"
                            : t.includes("Rates")
                              ? "Rate, currency and availability dates"
                              : t.includes("station")
                                ? "Station name and fulfillment responsibilities"
                                : t.includes("register")
                                  ? "Register name and location"
                                  : "Operation-specific configuration"
                      }
                    />
                  </Field>
                  <div className="flex gap-2">
                    <Button type="submit">
                      <Save />
                      Save configuration
                    </Button>
                    <Button type="button" variant="ghost" onClick={() => setTask(null)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              )}
            </div>
          ))}
          {saved && (
            <p role="status" className="mt-3 text-sm text-credit">
              Configuration saved. Setup progress updated.
            </p>
          )}
        </section>
        <section>
          <h2 className="mb-5 text-xl font-semibold">Operating context</h2>
          <div className="flex gap-3 border-t py-4">
            <MapPin className="size-5 text-muted-foreground" />
            <div>
              <p className="text-sm font-semibold">{location?.name}</p>
              <p className="mt-1 text-xs text-muted-foreground">{location?.address}</p>
            </div>
          </div>
          <div className="border-t py-4">
            <h3 className="text-sm font-semibold">Zones & stations</h3>
            {state.resources
              .filter((r) => r.operationId === op.id)
              .map((r) => (
                <p key={r.id} className="mt-3 flex items-center justify-between text-sm">
                  {r.name}
                  <span className="text-xs capitalize text-muted-foreground">{r.kind}</span>
                </p>
              ))}
            {!state.resources.some((r) => r.operationId === op.id) && (
              <p className="mt-2 text-sm text-muted-foreground">No zones or stations configured.</p>
            )}
            {canEdit && (
              <Button variant="link" asChild className="mt-2 px-0">
                <Link to="/workspace/structure">
                  Manage structure
                  <ArrowRight />
                </Link>
              </Button>
            )}
          </div>
          <div className="border-t py-4">
            <h3 className="text-sm font-semibold">Assigned team</h3>
            {state.assignments
              .filter((a) => a.operationIds.includes(op.id))
              .map((a) => (
                <p key={a.id} className="mt-3 flex items-center justify-between gap-3 text-sm">
                  {a.name}
                  <span className="text-xs capitalize text-muted-foreground">
                    {a.role} · {a.status}
                  </span>
                </p>
              ))}
          </div>
        </section>
      </div>
      <section className="mt-9 border-t pt-7">
        <h2 className="mb-4 text-xl font-semibold">{PRODUCT_LABELS[template.product]} workspace</h2>
        <div className="grid gap-5 md:grid-cols-3">
          {topicLabels.map((topic, i) => (
            <div key={topic} className="border-l-2 border-primary pl-4">
              <h3 className="text-sm font-semibold">{topic}</h3>
              <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">
                {op.setup[template.tasks[i] || ""] || "No configuration yet"}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-6 border-t pt-4 text-xs text-muted-foreground">
          Setup and operating context are available. Detailed {template.product} order, checkout and
          reservation workflows are upcoming; no financial or stock movements run here.
        </p>
      </section>
    </>
  );
}
