import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Barcode,
  ClipboardList,
  Crown,
  Landmark,
  PackageCheck,
  ScanLine,
  Settings2,
  ShieldAlert,
  ShoppingCart,
  Truck,
  UtensilsCrossed,
} from "lucide-react";
import { OperationNavigation } from "@/components/griv/rebuild/operation/Navigation";
import { Button } from "@/components/ui/button";
import {
  accessibleRetailWorkspaces,
  RETAIL_ROLES,
  RETAIL_WORKSPACE_TO_ROLE,
  type RetailState,
  type RetailWorkspaceSlug,
} from "@/lib/retail";

const RETAIL_TABS: { slug: RetailWorkspaceSlug; label: string; icon: typeof Barcode }[] = [
  { slug: "cashier", label: "Cashier", icon: Barcode },
  { slug: "sales-floor", label: "Sales Floor", icon: ScanLine },
  { slug: "replenishment", label: "Replenish", icon: ClipboardList },
  { slug: "receiving", label: "Receiving", icon: Truck },
  { slug: "supervisor", label: "Supervisor", icon: ShieldAlert },
  { slug: "manager", label: "Store Mgr", icon: Crown },
  { slug: "procurement", label: "Procurement", icon: ShoppingCart },
  { slug: "finance", label: "Finance", icon: Landmark },
  { slug: "setup", label: "Setup", icon: Settings2 },
];

export function RetailLayout({
  operationId,
  activeWorkspace,
  state,
  canManageBusiness,
  onSelectStaff,
  routeMode = "operation",
  error,
  notice,
  onDismissBanner,
  children,
}: {
  operationId: string;
  activeWorkspace: RetailWorkspaceSlug;
  state: RetailState;
  canManageBusiness: boolean;
  onSelectStaff: (staffId: string) => void;
  routeMode?: "operation" | "simulator";
  error?: string | null;
  notice?: string | null;
  onDismissBanner?: () => void;
  children: ReactNode;
}) {
  const activeStaff = state.staff.find((s) => s.id === state.activeStaffId) ?? state.staff[0];
  const allowed = new Set(accessibleRetailWorkspaces(activeStaff, canManageBusiness));
  const tabRole = activeWorkspace === "setup" ? null : RETAIL_WORKSPACE_TO_ROLE[activeWorkspace];
  const matchingStaff =
    tabRole && activeStaff?.role !== tabRole
      ? state.staff.find((s) => s.role === tabRole)
      : null;

  const heldBaskets = state.suspendedBaskets.filter((b) => b.status === "held").length;
  const openIssues = state.issues.filter((i) => i.status === "open").length;
  const openPos = state.purchaseOrders.filter(
    (p) => p.status === "approved" || p.status === "partially_received",
  ).length;
  const pendingSup =
    state.approvals.filter((a) => a.status === "pending").length +
    state.shifts.filter((s) => s.status === "variance_review").length +
    openIssues;
  const floorLoc = state.inventory.locations.find((l) => l.kind === "sales_floor")?.id ?? "sloc_mkt_floor";
  const lowShelves = state.products.filter((p) => {
    const item = state.inventory.items.find((i) => i.id === p.stockItemId);
    return (item?.balances[floorLoc] ?? 0) < p.shelfMinQty;
  }).length;

  const badge = (slug: RetailWorkspaceSlug): number => {
    if (slug === "cashier") return heldBaskets;
    if (slug === "replenishment") return lowShelves;
    if (slug === "receiving") return openPos;
    if (slug === "supervisor") return pendingSup;
    return 0;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {routeMode === "simulator" ? (
              <Link to="/retail" className="inline-flex items-center gap-1 hover:text-foreground">
                <ArrowLeft className="size-3.5" />
                {state.meta.operationName}
              </Link>
            ) : (
              <Link
                to="/operations/$operationId"
                params={{ operationId }}
                className="inline-flex items-center gap-1 hover:text-foreground"
              >
                <ArrowLeft className="size-3.5" />
                {state.meta.operationName}
              </Link>
            )}
            <span>/</span>
            <span className="font-medium text-foreground">Griv Retail</span>
            {state.scenarioTag && (
              <span className="rounded bg-highlight/70 px-2 py-0.5 text-[11px] font-medium text-highlight-foreground">
                Fictional sample: {state.scenarioTag}
              </span>
            )}
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight md:text-3xl">
            {RETAIL_TABS.find((t) => t.slug === activeWorkspace)?.label ?? "Griv Retail"} workspace
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {routeMode === "simulator" && (
            <Button variant="outline" size="sm" asChild>
              <Link to="/serve/$workspace" params={{ workspace: "inventory" }}>
                <UtensilsCrossed className="size-3.5" />
                Open Eni Serve (shared stock)
              </Link>
            </Button>
          )}
          {routeMode === "simulator" && matchingStaff && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onSelectStaff(matchingStaff.id)}
            >
              Act as {RETAIL_ROLES[matchingStaff.role].shortLabel} ({matchingStaff.name.split(" ")[0]})
            </Button>
          )}
          {routeMode === "simulator" ? <div className="flex items-center gap-2 rounded-lg border bg-cream/60 px-3 py-1.5 text-xs">
            <label htmlFor="retail-active-staff" className="text-muted-foreground">
              Operator
            </label>
            <select
              id="retail-active-staff"
              className="bg-transparent font-semibold text-foreground outline-none"
              value={activeStaff?.id ?? ""}
              onChange={(e) => onSelectStaff(e.target.value)}
            >
              {state.staff.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name} · {RETAIL_ROLES[st.role].shortLabel}
                </option>
              ))}
            </select>
          </div> : <p className="text-sm text-muted-foreground">Working as <span className="font-medium text-foreground">{activeStaff?.name}</span></p>}
        </div>
      </div>

      {routeMode === "operation" && <OperationNavigation operationId={operationId} active="operations" />}
      <nav aria-label="Griv Retail role workspaces" className="flex gap-1.5 overflow-x-auto pb-1">
        {RETAIL_TABS.filter((t) => allowed.has(t.slug)).map((tab) => {
          const count = badge(tab.slug);
          const active = tab.slug === activeWorkspace;
          const cls = `inline-flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
            active
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-foreground hover:bg-cream"
          }`;
          const inner = (
            <>
              <tab.icon className="size-3.5" />
              <span>{routeMode === "simulator" ? tab.label : ({floor:"Tables & orders",bar:"Bar fulfillment",kitchen:"Kitchen tickets",cashier:"Checkout", "floor-manager":"Approvals", inventory:"Stock",manager:"Performance",finance:"Reconciliation",setup:"Setup","sales-floor":"Product lookup",replenishment:"Replenishment",receiving:"Receiving",supervisor:"Approvals",procurement:"Purchasing"} as Record<string,string>)[tab.slug]}</span>
              {count > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                    active
                      ? "bg-primary-foreground/20 text-primary-foreground"
                      : "bg-highlight text-highlight-foreground"
                  }`}
                >
                  {count}
                </span>
              )}
            </>
          );
          return routeMode === "simulator" ? (
            <Link key={tab.slug} to="/retail/$workspace" params={{ workspace: tab.slug }} className={cls}>
              {inner}
            </Link>
          ) : (
            <Link
              key={tab.slug}
              to="/operations/$operationId/retail/$workspace"
              params={{ operationId, workspace: tab.slug }}
              className={cls}
            >
              {inner}
            </Link>
          );
        })}
      </nav>

      <p className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/50 px-3.5 py-2 text-xs text-muted-foreground">
        <PackageCheck className="size-3.5 shrink-0 text-primary" />
        <span>
          Saved locally in this browser and linked to shared location stock ({state.meta.locationName}
          ). Keyboard barcode scanners work directly in scan inputs; card/transfer payments are
          simulated and printers, cash drawers, scales and camera scanners are not connected.
        </span>
      </p>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <span>{error}</span>
          {onDismissBanner && (
            <Button size="sm" variant="ghost" onClick={onDismissBanner}>
              Dismiss
            </Button>
          )}
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg border border-credit/30 bg-success/30 px-4 py-3 text-sm text-foreground"
        >
          <span>{notice}</span>
          {onDismissBanner && (
            <Button size="sm" variant="ghost" onClick={onDismissBanner}>
              Dismiss
            </Button>
          )}
        </div>
      )}

      <div>{children}</div>
    </div>
  );
}