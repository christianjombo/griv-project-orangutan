import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, MapPin, CircleCheck, Circle, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { templates } from "@/lib/sim/rebuild/model";
import {
  assignAccountOperationLocation,
  saveAccountOperationSetup,
  useAccountWorkspace,
} from "@/lib/account/workspace";
import { PRODUCT_LABELS } from "@/lib/hierarchy/model";
import { PageTitle, Restricted } from "./Shell";
import { Field } from "./Register";
import { categoryIcons } from "./Overview";
import { ServeHome } from "@/components/griv/serve/ServeHome";
import { RetailHome } from "@/components/griv/retail/RetailHome";

export function OperationWorkspace({ operationId }: { operationId: string }) {
  const account = useAccountWorkspace();
  const [task, setTask] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const [saved, setSaved] = useState(false);

  if (account.isLoading) {
    return <p className="py-12 text-sm text-muted-foreground">Loading operation…</p>;
  }
  const op = account.visibleOperations.find((o) => o.id === operationId);
  if (!op) return <Restricted />;

  const template = templates[op.category];
  const Icon = categoryIcons[op.category];
  const ready = template.tasks.every((t) => Boolean(op.setup[t]?.trim()));
  const location = op.location_id
    ? account.locations.find((l) => l.id === op.location_id)
    : undefined;
  const businessLocations = account.locations.filter((l) => l.business_id === op.business_id);
  const opZones = account.zones.filter((z) => z.operationId === op.id);
  const business = account.businesses.find((b) => b.id === op.business_id);
  const canEdit = account.canManageBusiness;
  const isServe = template.product === "serve";
  const isRetail = template.product === "retail";

  return (
    <>
      <PageTitle
        eyebrow={`${PRODUCT_LABELS[template.product]} / ${location?.name ?? "Location assignment required"}`}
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
      {isServe && (
        <section className="mb-10">
          <ServeHome
            meta={{
              operationId: op.id,
              operationName: op.name,
              businessId: op.business_id,
              businessName: business?.name ?? "Griv Business",
              locationId: op.location_id ?? `unassigned_${op.business_id}`,
              locationName: location?.name ?? "Unassigned location",
              currency: "NGN",
            }}
            ownerName={account.activeMembership?.display_name ?? "Operation Owner"}
            canManageBusiness={canEdit}
          />
        </section>
      )}
      {isRetail && (
        <section className="mb-10">
          <RetailHome
            meta={{
              operationId: op.id,
              operationName: op.name,
              businessId: op.business_id,
              businessName: business?.name ?? "Griv Business",
              locationId: op.location_id ?? `unassigned_${op.business_id}`,
              locationName: location?.name ?? "Unassigned location",
              currency: "NGN",
            }}
            ownerName={account.activeMembership?.display_name ?? "Store Manager"}
            canManageBusiness={canEdit}
          />
        </section>
      )}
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
            <div className="flex-1">
              <p className="text-sm font-semibold">
                {location?.name ?? "Location assignment required"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {location
                  ? location.address || "Operating address pending"
                  : "Assign a physical Location before marking this operation ready."}
              </p>
              {!location && canEdit && businessLocations.length > 0 && (
                <select
                  aria-label="Assign location"
                  className="field mt-2 h-9 text-xs"
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) {
                      void assignAccountOperationLocation(op.id, e.target.value);
                    }
                  }}
                >
                  <option value="">Choose a location…</option>
                  {businessLocations.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
          {opZones.length > 0 && (
            <div className="border-t py-4">
              <h3 className="text-sm font-semibold">Configured zones</h3>
              <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                {opZones.map((z) => (
                  <li key={z.id}>{z.name} (Zone)</li>
                ))}
              </ul>
            </div>
          )}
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
      <section className="mt-9 border-t pt-7">
        <h2 className="mb-4 text-xl font-semibold">{PRODUCT_LABELS[template.product]} workspace</h2>
        <div className="grid gap-5 md:grid-cols-3">
          {template.tasks.map((topic) => (
            <div key={topic} className="border-l-2 border-primary pl-4">
              <h3 className="text-sm font-semibold">{topic}</h3>
              <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">
                {op.setup[topic] || "No configuration yet"}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-6 border-t pt-4 text-xs text-muted-foreground">
          {isServe
            ? "Griv Serve role workspaces above operate on browser-local state for this operation; electronic payments remain simulated until live providers are connected."
            : isRetail
              ? "Griv Retail role workspaces above operate on browser-local state linked to shared location stock; electronic payments remain simulated until live providers are connected."
              : `Initial setup and operating context are saved. Detailed ${template.product} operational workflows are upcoming; no live financial or stock movements execute here yet.`}
        </p>
      </section>
    </>
  );
}
