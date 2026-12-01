import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Barcode,
  ClipboardList,
  Crown,
  Landmark,
  RotateCcw,
  ScanLine,
  Settings2,
  ShieldAlert,
  ShoppingCart,
  Sparkles,
  Truck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import {
  accessibleRetailWorkspaces,
  computeRetailFinanceSummary,
  RETAIL_ROLES,
  useRetailOperation,
  type RetailContextMeta,
  type RetailRole,
  type RetailScenarioId,
} from "@/lib/retail";

const ROLE_CARDS: { role: RetailRole; icon: typeof Barcode }[] = [
  { role: "cashier", icon: Barcode },
  { role: "sales_associate", icon: ScanLine },
  { role: "replenishment_officer", icon: ClipboardList },
  { role: "receiving_clerk", icon: Truck },
  { role: "supervisor", icon: ShieldAlert },
  { role: "store_manager", icon: Crown },
  { role: "procurement_manager", icon: ShoppingCart },
  { role: "finance_officer", icon: Landmark },
];

export function RetailHome({
  meta,
  ownerName,
  canManageBusiness,
  routeMode = "operation",
  autoSeed,
}: {
  meta: RetailContextMeta;
  ownerName: string;
  canManageBusiness: boolean;
  routeMode?: "operation" | "simulator";
  autoSeed?: RetailScenarioId;
}) {
  const { state, setActiveStaffId, loadScenario, reset } = useRetailOperation(
    meta,
    ownerName,
    autoSeed,
  );
  const activeStaff = state.staff.find((s) => s.id === state.activeStaffId) ?? state.staff[0];
  const allowed = new Set(accessibleRetailWorkspaces(activeStaff, canManageBusiness));
  const fin = computeRetailFinanceSummary(state);
  const openShifts = state.shifts.filter((s) => s.status === "open").length;
  const configured = state.products.length > 0;

  return (
    <div className="space-y-8">
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Active catalog SKUs</p>
          <p className="mt-1 font-mono text-2xl font-semibold">{state.products.length}</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Open register shifts</p>
          <p className="mt-1 font-mono text-2xl font-semibold">{openShifts}</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Net retail sales</p>
          <p className="mt-1 font-mono text-2xl font-semibold">
            {formatMoney(fin.netSales, meta.currency, { decimals: false })}
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Stock valuation (shared)</p>
          <p className="mt-1 font-mono text-2xl font-semibold">
            {formatMoney(fin.inventoryValuation, meta.currency, { decimals: false })}
          </p>
        </div>
      </section>

      <section className="rounded-xl border bg-cream/60 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold">
              {configured ? "Fictional sample setups & configuration" : "Get started with Griv Retail"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Load a clearly labelled fictional retail store setup into this operation or configure
              your own catalog, registers, and stock locations in Setup.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm">
              {routeMode === "simulator" ? (
                <Link to="/retail/$workspace" params={{ workspace: "setup" }}>
                  <Settings2 className="size-4" />
                  Open Retail Setup
                </Link>
              ) : (
                <Link
                  to="/operations/$operationId/retail/$workspace"
                  params={{ operationId: meta.operationId, workspace: "setup" }}
                >
                  <Settings2 className="size-4" />
                  Open Retail Setup
                </Link>
              )}
            </Button>
            {configured && canManageBusiness && (
              <Button size="sm" variant="outline" onClick={reset}>
                <RotateCcw className="size-4" />
                Clear local Retail data
              </Button>
            )}
          </div>
        </div>
        {canManageBusiness && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => loadScenario("eni-supermarket")}>
              <Sparkles className="size-3.5" />
              Load Eni Stores Supermarket (shared with Serve)
            </Button>
            <Button size="sm" variant="outline" onClick={() => loadScenario("small-shop")}>
              Load Small Convenience Store (50 SKUs)
            </Button>
            <Button size="sm" variant="outline" onClick={() => loadScenario("multi-branch")}>
              Load Multi-Branch Retailer (2 branches)
            </Button>
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Eight connected Retail role workspaces</h2>
          <p className="text-sm text-muted-foreground">
            Every role reads and writes one live operation state and shares stock quantities with
            Griv Serve at the same location. Click any role card to open it as that staff member.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {ROLE_CARDS.map(({ role, icon: Icon }) => {
            const def = RETAIL_ROLES[role];
            const unlocked = allowed.has(def.defaultWorkspace);
            const staffForRole = state.staff.find((s) => s.role === role);
            return (
              <article
                key={role}
                className="flex flex-col rounded-xl border bg-card p-5 transition-colors hover:border-primary/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="grid size-10 place-items-center rounded-lg bg-cream text-primary">
                    <Icon className="size-5" />
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {staffForRole?.name ?? def.shortLabel}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-semibold">{def.label}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {def.description}
                </p>
                <div className="mt-auto pt-4">
                  {unlocked ? (
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      asChild
                      onClick={() => {
                        if (staffForRole) setActiveStaffId(staffForRole.id);
                      }}
                    >
                      {routeMode === "simulator" ? (
                        <Link to="/retail/$workspace" params={{ workspace: def.defaultWorkspace }}>
                          Open {def.shortLabel}
                          <ArrowRight className="size-3.5" />
                        </Link>
                      ) : (
                        <Link
                          to="/operations/$operationId/retail/$workspace"
                          params={{
                            operationId: meta.operationId,
                            workspace: def.defaultWorkspace,
                          }}
                        >
                          Open {def.shortLabel}
                          <ArrowRight className="size-3.5" />
                        </Link>
                      )}
                    </Button>
                  ) : (
                    <span className="block rounded-md border bg-muted/40 px-3 py-1.5 text-center text-xs text-muted-foreground">
                      Restricted to {def.shortLabel}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}