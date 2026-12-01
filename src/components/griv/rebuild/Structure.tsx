import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Plus, Building2, MapPin, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { templates, type Category } from "@/lib/sim/rebuild/model";
import { workspaceCreateBusinessAction } from "@/lib/sim/rebuild/registration";
import {
  addAccountLocation,
  addAccountOperation,
  assignAccountOperationLocation,
  useAccountWorkspace,
} from "@/lib/account/workspace";
import { PageTitle, Restricted } from "./Shell";
import { Field } from "./Register";

export function Structure() {
  const account = useAccountWorkspace();
  const createAction = workspaceCreateBusinessAction();
  const [kind, setKind] = useState<"location" | "operation" | null>(null);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [target, setTarget] = useState("");
  const [category, setCategory] = useState<Category>("restaurant");

  if (!account.canManageBusiness || !account.activeBusiness) return <Restricted />;
  const biz = account.activeBusiness;
  const locations = account.locations.filter((l) => l.business_id === biz.id);
  const operations = account.operations.filter((o) => o.business_id === biz.id);
  const zones = account.zones.filter((z) => z.businessId === biz.id);
  const unassignedOps = operations.filter(
    (o) => !o.location_id || o.location_assignment_status === "assignment_required",
  );

  const openDialog = (type: "location" | "operation", locId?: string) => {
    setKind(type);
    setName("");
    setAddress("");
    setTarget(locId ?? locations[0]?.id ?? "");
  };

  return (
    <>
      <PageTitle
        eyebrow="BUSINESS STRUCTURE"
        title="Business structure"
        description="Locations and operations registered under your Griv account."
        action={
          <Button asChild>
            <Link to={createAction.to}>
              <Plus />
              {createAction.label}
            </Link>
          </Button>
        }
      />
      <section className="mb-8 flex flex-wrap items-center justify-between gap-4 border-y py-5">
        <div className="flex items-center gap-3">
          <Building2 className="size-6 text-primary" />
          <div>
            <h2 className="text-xl font-semibold">{biz.name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {biz.organization_name || "Independent business · No organization required"} ·{" "}
              {biz.legal_form}
              {biz.organization_association_status === "pending_approval"
                ? " · Organization association pending approval"
                : ""}
            </p>
          </div>
        </div>
        <Button variant="outline" onClick={() => openDialog("location")}>
          <Plus />
          Add location
        </Button>
      </section>
      {unassignedOps.length > 0 && (
        <section className="mb-8 rounded-xl border border-primary/40 bg-highlight/50 p-5">
          <h2 className="text-base font-semibold">Outstanding location assignments</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            These operations were marked as operating at different sites. Assign each to a location
            before marking it ready.
          </p>
          <div className="mt-4 space-y-2.5">
            {unassignedOps.map((op) => (
              <div
                key={op.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3.5"
              >
                <div>
                  <p className="text-sm font-semibold">{op.name}</p>
                  <p className="text-xs text-muted-foreground">{templates[op.category].label}</p>
                </div>
                <select
                  aria-label={`Assign location for ${op.name}`}
                  className="field h-9 w-auto min-w-44 text-xs"
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) {
                      void assignAccountOperationLocation(op.id, e.target.value);
                    }
                  }}
                >
                  <option value="">Assign a location…</option>
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </section>
      )}
      {locations.map((loc) => (
        <section key={loc.id} className="mb-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <MapPin className="size-5 text-primary" />
              <div>
                <h2 className="text-lg font-semibold">{loc.name}</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {loc.address || "Operating address pending"}
                  {loc.state_region ? ` · ${loc.state_region}, ${loc.country}` : ""}
                </p>
              </div>
            </div>
            <Button variant="outline" onClick={() => openDialog("operation", loc.id)}>
              <Plus />
              Add operation
            </Button>
          </div>
          <div className="ml-2 border-l pl-6">
            {operations
              .filter((o) => o.location_id === loc.id)
              .map((op) => {
                const opZones = zones.filter((z) => z.operationId === op.id);
                return (
                  <div key={op.id} className="border-b py-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <Link
                        to="/operations/$operationId"
                        params={{ operationId: op.id }}
                        className="flex items-center gap-3 font-medium"
                      >
                        {op.name}
                        <ArrowUpRight className="size-4 text-primary" />
                      </Link>
                      <span className="text-xs text-muted-foreground">
                        {templates[op.category].label}
                      </span>
                    </div>
                    {opZones.length > 0 && (
                      <div className="mt-2 ml-3 space-y-1 border-l pl-3 text-xs text-muted-foreground">
                        {opZones.map((z) => (
                          <p key={z.id}>
                            <span className="font-medium text-foreground">{z.name}</span> (Zone)
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </section>
      ))}
      <div className="mt-8 border-t pt-5 text-sm text-muted-foreground">
        Legal entities and financial-account ownership remain separate. Organization membership
        alone never grants access to money or records.
      </div>
      <Dialog open={kind !== null} onOpenChange={(o) => { if (!o) setKind(null); }}>
        <DialogContent>
          <DialogTitle>Add {kind}</DialogTitle>
          <DialogDescription>Saved to {biz.name} under your Griv account.</DialogDescription>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) return;
              const action =
                kind === "location"
                  ? addAccountLocation(biz.id, name, address)
                  : addAccountOperation(biz.id, target, name, category);
              void action.then(async () => {
                await account.refresh();
                setKind(null);
              });
            }}
          >
            <Field label="Name">
              <input required className="field" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            {kind === "location" && (
              <Field label="Address">
                <input required className="field" value={address} onChange={(e) => setAddress(e.target.value)} />
              </Field>
            )}
            {kind === "operation" && (
              <>
                <Field label="Location">
                  <select required className="field" value={target} onChange={(e) => setTarget(e.target.value)}>
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Operation category">
                  <select
                    className="field"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as Category)}
                  >
                    {(Object.keys(templates) as Category[]).map((c) => (
                      <option key={c} value={c}>
                        {templates[c].label}
                      </option>
                    ))}
                  </select>
                </Field>
              </>
            )}
            <Button type="submit" className="w-full">
              <Plus />
              Add {kind}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
