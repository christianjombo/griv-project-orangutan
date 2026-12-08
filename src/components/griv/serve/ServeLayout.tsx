import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Calculator,
  ChefHat,
  ClipboardCheck,
  Crown,
  Landmark,
  Package,
  Settings2,
  UtensilsCrossed,
  Wine,
} from "lucide-react";
import { OperationNavigation } from "@/components/griv/rebuild/operation/Navigation";
import { Button } from "@/components/ui/button";
import {
  accessibleWorkspacesForStaff,
  SERVE_ROLES,
  WORKSPACE_TO_ROLE,
  type ServeState,
  type ServeWorkspaceSlug,
} from "@/lib/serve";

const WORKSPACE_TABS: {
  slug: ServeWorkspaceSlug;
  label: string;
  icon: typeof UtensilsCrossed;
}[] = [
  { slug: "floor", label: "Floor", icon: UtensilsCrossed },
  { slug: "bar", label: "Bar", icon: Wine },
  { slug: "kitchen", label: "Kitchen", icon: ChefHat },
  { slug: "cashier", label: "Cashier", icon: Calculator },
  { slug: "floor-manager", label: "Floor Mgr", icon: ClipboardCheck },
  { slug: "inventory", label: "Inventory", icon: Package },
  { slug: "manager", label: "General Mgr", icon: Crown },
  { slug: "finance", label: "Finance", icon: Landmark },
  { slug: "setup", label: "Setup", icon: Settings2 },
];

export function ServeLayout({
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
  activeWorkspace: ServeWorkspaceSlug;
  state: ServeState;
  canManageBusiness: boolean;
  onSelectStaff: (staffId: string) => void;
  routeMode?: "operation" | "simulator";
  error?: string | null;
  notice?: string | null;
  onDismissBanner?: () => void;
  children: ReactNode;
}) {
  const activeStaff = state.staff.find((s) => s.id === state.activeStaffId) ?? state.staff[0];
  const allowed = new Set(accessibleWorkspacesForStaff(activeStaff, canManageBusiness));
  const tabRole = activeWorkspace === "setup" ? null : WORKSPACE_TO_ROLE[activeWorkspace];
  const matchingStaff =
    tabRole && activeStaff?.role !== tabRole
      ? state.staff.find((s) => s.role === tabRole)
      : null;

  const openKitchen = state.tickets.filter(
    (t) => t.stationKind !== "bar" && t.status !== "handed_over" && t.status !== "cancelled",
  ).length;
  const openBar = state.tickets.filter(
    (t) => t.stationKind === "bar" && t.status !== "handed_over" && t.status !== "cancelled",
  ).length;
  const unpaidBills = state.bills.filter(
    (b) => b.status === "open" || b.status === "partially_paid",
  ).length;
  const pendingApprovals = state.approvals.filter((a) => a.status === "pending").length;

  const badgeCount = (slug: ServeWorkspaceSlug): number => {
    if (slug === "kitchen") return openKitchen;
    if (slug === "bar") return openBar;
    if (slug === "cashier") return unpaidBills;
    if (slug === "floor-manager") return pendingApprovals;
    return 0;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {routeMode === "simulator" ? (
              <Link to="/serve" className="inline-flex items-center gap-1 hover:text-foreground">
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
            <span className="font-medium text-foreground">Griv Serve</span>
            {state.scenarioTag && (
              <span className="rounded bg-highlight/70 px-2 py-0.5 text-[11px] font-medium text-highlight-foreground">
                Fictional sample: {state.scenarioTag}
              </span>
            )}
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight md:text-3xl">
            {WORKSPACE_TABS.find((t) => t.slug === activeWorkspace)?.label ?? "Griv Serve"} workspace
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {routeMode === "simulator" && matchingStaff && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onSelectStaff(matchingStaff.id)}
            >
              Act as {SERVE_ROLES[matchingStaff.role].shortLabel} ({matchingStaff.name.split(" ")[0]})
            </Button>
          )}
          {routeMode === "simulator" ? <div className="flex items-center gap-2 rounded-lg border bg-cream/60 px-3 py-1.5 text-xs">
            <label htmlFor="serve-active-staff" className="text-muted-foreground">
              Operator
            </label>
            <select
              id="serve-active-staff"
              className="bg-transparent font-semibold text-foreground outline-none"
              value={activeStaff?.id ?? ""}
              onChange={(e) => onSelectStaff(e.target.value)}
            >
              {state.staff.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name} · {SERVE_ROLES[st.role].shortLabel}
                </option>
              ))}
            </select>
          </div> : <p className="text-sm text-muted-foreground">Working as <span className="font-medium text-foreground">{activeStaff?.name}</span></p>}
        </div>
      </div>

      {routeMode === "operation" && <OperationNavigation operationId={operationId} active="operations" />}
      <nav
        aria-label="Griv Serve role workspaces"
        className="flex gap-1.5 overflow-x-auto pb-1"
      >
        {WORKSPACE_TABS.filter((t) => allowed.has(t.slug)).map((tab) => {
          const count = badgeCount(tab.slug);
          const active = tab.slug === activeWorkspace;
          const tabClass = `inline-flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
            active
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-foreground hover:bg-cream"
          }`;
          const tabInner = (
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
            <Link
              key={tab.slug}
              to="/serve/$workspace"
              params={{ workspace: tab.slug }}
              className={tabClass}
            >
              {tabInner}
            </Link>
          ) : (
            <Link
              key={tab.slug}
              to="/operations/$operationId/serve/$workspace"
              params={{ operationId, workspace: tab.slug }}
              className={tabClass}
            >
              {tabInner}
            </Link>
          );
        })}
      </nav>

      <p className="rounded-lg border bg-muted/50 px-3.5 py-2 text-xs text-muted-foreground">
        Records in this Serve operation are saved locally in this browser (shared across all eight
        role workspaces on this device). Electronic card and transfer payments are simulated until a
        live payment provider is connected.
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