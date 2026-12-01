import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Plus, Building2, MapPin, ArrowUpRight, Network, Layers3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { usePlatform } from "@/lib/sim/rebuild/store";
import { canManage, templates, type Category } from "@/lib/sim/rebuild/model";
import { workspaceCreateBusinessAction } from "@/lib/sim/rebuild/registration";
import { useWorkspaceMode } from "@/lib/account/auth";
import {
  addAccountLocation,
  addAccountOperation,
  useAccountWorkspace,
} from "@/lib/account/workspace";
import { PageTitle, Restricted } from "./Shell";
import { Field } from "./Register";
export function Structure() {
  const [state, update] = usePlatform();
  const { mode, isAuthenticated } = useWorkspaceMode();
  const account = useAccountWorkspace();
  const isAccount = mode === "account" && isAuthenticated;
  const createAction = workspaceCreateBusinessAction(isAccount ? "account" : "demo");
  const [kind, setKind] = useState<
    "organization" | "location" | "operation" | "zone" | "station" | null
  >(null);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [target, setTarget] = useState("");
  const [category, setCategory] = useState<Category>("restaurant");
  const [parent, setParent] = useState("");

  if (isAccount) {
    if (!account.canManageBusiness || !account.activeBusiness) return <Restricted />;
    const biz = account.activeBusiness;
    const locations = account.locations.filter((l) => l.business_id === biz.id);
    const operations = account.operations.filter((o) => o.business_id === biz.id);
    const openAccountDialog = (type: "location" | "operation", locId?: string) => {
      setKind(type);
      setName("");
      setAddress("");
      setTarget(locId ?? locations[0]?.id ?? "");
    };
    return (
      <>
        <PageTitle
          eyebrow="ACCOUNT BUSINESS STRUCTURE"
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
              </p>
            </div>
          </div>
          <Button variant="outline" onClick={() => openAccountDialog("location")}>
            <Plus />
            Add location
          </Button>
        </section>
        {locations.map((loc) => (
          <section key={loc.id} className="mb-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <MapPin className="size-5 text-primary" />
                <div>
                  <h2 className="text-lg font-semibold">{loc.name}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">{loc.address}</p>
                </div>
              </div>
              <Button variant="outline" onClick={() => openAccountDialog("operation", loc.id)}>
                <Plus />
                Add operation
              </Button>
            </div>
            <div className="ml-2 border-l pl-6">
              {operations
                .filter((o) => o.location_id === loc.id)
                .map((op) => (
                  <div key={op.id} className="flex flex-wrap items-center justify-between gap-3 border-b py-4">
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
                ))}
            </div>
          </section>
        ))}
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

  if (!canManage(state)) return <Restricted />;
  const business = state.businesses.find((b) => b.id === state.activeBusinessId);
  const locations = state.locations.filter((l) => l.businessId === state.activeBusinessId);
  const operations = state.operations.filter((o) => o.businessId === state.activeBusinessId);
  const open = (type: typeof kind) => {
    setKind(type);
    setName("");
    setAddress("");
    setTarget(type === "operation" ? locations[0]?.id || "" : operations[0]?.id || "");
    setParent("");
  };
  return (
    <>
      <PageTitle
        eyebrow="BUSINESS MANAGEMENT"
        title="Business structure"
        description="Businesses, locations and operations — connected without losing their individuality."
        action={
          <Button asChild>
            <Link to={createAction.to}>
              <Plus />
              {createAction.label}
            </Link>
          </Button>
        }
      />
      <section className="mb-8 border-y py-5">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex flex-1 items-center gap-3">
            <Building2 className="size-6 text-primary" />
            <div>
              <h2 className="text-xl font-semibold">{business?.name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {business?.organizationId
                  ? state.organizations.find((o) => o.id === business.organizationId)?.name
                  : "Independent business · No organization required"}
              </p>
            </div>
          </div>
          <Button variant="outline" onClick={() => open("organization")}>
            <Plus />
            Create organization
          </Button>
          <Button variant="outline" onClick={() => open("location")}>
            <Plus />
            Add location
          </Button>
        </div>
        <label className="mt-5 block max-w-md text-sm">
          Organization (optional)
          <select
            className="field mt-2"
            value={business?.organizationId || ""}
            onChange={(e) =>
              update((s) => ({
                ...s,
                businesses: s.businesses.map((b) =>
                  b.id === s.activeBusinessId
                    ? { ...b, organizationId: e.target.value || null }
                    : b,
                ),
              }))
            }
          >
            <option value="">Independent business</option>
            {state.organizations.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
      </section>
      {locations.map((location) => (
        <section key={location.id} className="mb-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <MapPin className="size-5 text-primary" />
              <div>
                <h2 className="text-lg font-semibold">{location.name}</h2>
                <p className="mt-1 text-xs text-muted-foreground">{location.address}</p>
              </div>
            </div>
            <Button
              variant="outline"
              onClick={() => {
                open("operation");
                setTarget(location.id);
              }}
            >
              <Plus />
              Add operation
            </Button>
          </div>
          <div className="ml-2 border-l pl-6">
            {operations
              .filter((o) => o.locationId === location.id)
              .map((op) => (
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
                  <div className="mt-3 flex flex-wrap gap-2">
                    {state.resources
                      .filter((r) => r.operationId === op.id)
                      .map((r) => (
                        <span key={r.id} className="rounded-md bg-muted px-3 py-2 text-xs">
                          {r.kind === "zone" ? "Zone" : "Station"} · {r.name}
                          {r.parentZoneId
                            ? ` → ${state.resources.find((p) => p.id === r.parentZoneId)?.name}`
                            : ""}
                        </span>
                      ))}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        open("zone");
                        setTarget(op.id);
                      }}
                    >
                      <Plus />
                      Zone
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        open("station");
                        setTarget(op.id);
                      }}
                    >
                      <Plus />
                      Station
                    </Button>
                  </div>
                </div>
              ))}
          </div>
        </section>
      ))}
      <div className="mt-8 border-t pt-5 text-sm text-muted-foreground">
        Legal entities and financial-account ownership remain separate. Organization membership
        alone never grants access to money or records.
      </div>
      <Dialog
        open={kind !== null}
        onOpenChange={(o) => {
          if (!o) setKind(null);
        }}
      >
        <DialogContent>
          <DialogTitle>Create {kind}</DialogTitle>
          <DialogDescription>
            {kind === "organization"
              ? "An optional portfolio grouping. It does not own financial accounts automatically."
              : "Changes are saved in this isolated training workspace."}
          </DialogDescription>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) return;
              const id = `${kind}_${crypto.randomUUID()}`;
              update((s) => {
                if (kind === "organization")
                  return {
                    ...s,
                    organizations: [...s.organizations, { id, name }],
                    businesses: s.businesses.map((b) =>
                      b.id === s.activeBusinessId ? { ...b, organizationId: id } : b,
                    ),
                  };
                if (kind === "location")
                  return {
                    ...s,
                    locations: [
                      ...s.locations,
                      { id, businessId: s.activeBusinessId, name, address },
                    ],
                  };
                if (
                  kind === "operation" &&
                  s.locations.some((l) => l.id === target && l.businessId === s.activeBusinessId)
                )
                  return {
                    ...s,
                    operations: [
                      ...s.operations,
                      {
                        id,
                        name,
                        businessId: s.activeBusinessId,
                        locationId: target,
                        category,
                        setup: {},
                      },
                    ],
                  };
                if (
                  (kind === "zone" || kind === "station") &&
                  s.operations.some((o) => o.id === target && o.businessId === s.activeBusinessId)
                )
                  return {
                    ...s,
                    resources: [
                      ...s.resources,
                      {
                        id,
                        name,
                        kind,
                        operationId: target,
                        parentZoneId: kind === "zone" ? parent || null : null,
                      },
                    ],
                  };
                return s;
              });
              setKind(null);
            }}
          >
            <Field label="Name">
              <input
                required
                className="field"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            {kind === "location" && (
              <Field label="Address">
                <input
                  required
                  className="field"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </Field>
            )}
            {kind === "operation" && (
              <>
                <Field label="Location">
                  <select
                    required
                    className="field"
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                  >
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
            {(kind === "zone" || kind === "station") && (
              <Field label="Operation">
                <select
                  required
                  className="field"
                  value={target}
                  onChange={(e) => {
                    setTarget(e.target.value);
                    setParent("");
                  }}
                >
                  {operations.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {kind === "zone" && (
              <Field label="Parent zone (optional)">
                <select
                  className="field"
                  value={parent}
                  onChange={(e) => setParent(e.target.value)}
                >
                  <option value="">Top-level zone</option>
                  {state.resources
                    .filter((r) => r.kind === "zone" && r.operationId === target)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                </select>
              </Field>
            )}
            <Button type="submit" className="w-full">
              <Plus />
              Create {kind}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
