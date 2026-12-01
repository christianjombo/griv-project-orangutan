import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Calculator,
  ChefHat,
  ClipboardCheck,
  Crown,
  Landmark,
  Package,
  RotateCcw,
  Settings2,
  Sparkles,
  UtensilsCrossed,
  Wine,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import {
  accessibleWorkspacesForStaff,
  computeFinanceSummary,
  SERVE_ROLES,
  useServeOperation,
  type ScenarioId,
  type ServeAutoSeed,
  type ServeContextMeta,
  type ServeRole,
} from "@/lib/serve";

const ROLE_CARDS: { role: ServeRole; icon: typeof UtensilsCrossed }[] = [
  { role: "waiter", icon: UtensilsCrossed },
  { role: "bartender", icon: Wine },
  { role: "chef", icon: ChefHat },
  { role: "cashier", icon: Calculator },
  { role: "floor_manager", icon: ClipboardCheck },
  { role: "inventory_manager", icon: Package },
  { role: "general_manager", icon: Crown },
  { role: "accountant", icon: Landmark },
];

export function ServeHome({
  meta,
  ownerName,
  canManageBusiness,
  routeMode = "operation",
  autoSeed,
}: {
  meta: ServeContextMeta;
  ownerName: string;
  canManageBusiness: boolean;
  routeMode?: "operation" | "simulator";
  autoSeed?: ServeAutoSeed;
}) {
  const { state, setActiveStaffId, loadScenario, reset } = useServeOperation(
    meta,
    ownerName,
    autoSeed,
  );
  const activeStaff = state.staff.find((s) => s.id === state.activeStaffId) ?? state.staff[0];
  const allowed = new Set(accessibleWorkspacesForStaff(activeStaff, canManageBusiness));
  const fin = computeFinanceSummary(state);

  const activeSessions = state.sessions.filter((s) => s.status !== "closed").length;
  const openTickets = state.tickets.filter(
    (t) => t.status !== "handed_over" && t.status !== "cancelled",
  ).length;
  const pendingApprovals = state.approvals.filter((a) => a.status === "pending").length;
  const configured = state.tables.length > 0 || state.menu.length > 0;

  const handleLoad = (scenario: ScenarioId, withVipJourney = false) => {
    loadScenario(scenario, { withVipJourney });
  };

  return (
    <div className="space-y-8">
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Active guest sessions</p>
          <p className="mt-1 font-mono text-2xl font-semibold">{activeSessions}</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Open kitchen & bar tickets</p>
          <p className="mt-1 font-mono text-2xl font-semibold">{openTickets}</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Recognized sales</p>
          <p className="mt-1 font-mono text-2xl font-semibold">
            {formatMoney(fin.netRecognizedSales, meta.currency, { decimals: false })}
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">Pending approvals</p>
          <p className="mt-1 font-mono text-2xl font-semibold">{pendingApprovals}</p>
        </div>
      </section>

      <section className="rounded-xl border bg-cream/60 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold">
              {configured ? "Fictional sample setups & configuration" : "Get started with Griv Serve"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Configure your own tables, stations and menu in Setup, or load a clearly labelled
              fictional setup into this operation to run end-to-end hospitality workflows immediately.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm">
              {routeMode === "simulator" ? (
                <Link to="/serve/$workspace" params={{ workspace: "setup" }}>
                  <Settings2 className="size-4" />
                  Open Serve Setup
                </Link>
              ) : (
                <Link
                  to="/operations/$operationId/serve/$workspace"
                  params={{ operationId: meta.operationId, workspace: "setup" }}
                >
                  <Settings2 className="size-4" />
                  Open Serve Setup
                </Link>
              )}
            </Button>
            {configured && canManageBusiness && (
              <Button size="sm" variant="outline" onClick={reset}>
                <RotateCcw className="size-4" />
                Clear local Serve data
              </Button>
            )}
          </div>
        </div>
        {canManageBusiness && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => handleLoad("eni-stores", true)}>
              <Sparkles className="size-3.5" />
              Load Eni Stores + Emmanuel VIP scenario
            </Button>
            <Button size="sm" variant="outline" onClick={() => handleLoad("eni-stores", false)}>
              Load Eni Stores (clean floor)
            </Button>
            <Button size="sm" variant="outline" onClick={() => handleLoad("single-restaurant")}>
              Load Single Restaurant
            </Button>
            <Button size="sm" variant="outline" onClick={() => handleLoad("club-uranium")}>
              Load Club Uranium
            </Button>
          </div>
        )}
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold">Role workspaces</h2>
            <p className="text-sm text-muted-foreground">
              All eight hospitality workspaces share one live operational store for this operation.
            </p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ROLE_CARDS.filter((c) => allowed.has(SERVE_ROLES[c.role].workspace)).map(
            ({ role, icon: Icon }) => {
              const info = SERVE_ROLES[role];
              const matchingStaff = state.staff.find((s) => s.role === role);
              const activateRole = () => {
                if (matchingStaff) setActiveStaffId(matchingStaff.id);
              };
              const cardClass =
                "group flex flex-col justify-between rounded-xl border bg-card p-5 transition-colors hover:border-primary hover:bg-cream/40";
              const cardInner = (
                <>
                  <div>
                    <span className="grid size-10 place-items-center rounded-lg bg-cream text-foreground group-hover:bg-primary group-hover:text-primary-foreground">
                      <Icon className="size-5" />
                    </span>
                    <h3 className="mt-4 text-sm font-semibold">{info.label}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      {info.summary}
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-primary">
                    Open workspace
                    <ArrowRight className="size-3.5" />
                  </span>
                </>
              );
              return routeMode === "simulator" ? (
                <Link
                  key={role}
                  to="/serve/$workspace"
                  params={{ workspace: info.workspace }}
                  onClick={activateRole}
                  className={cardClass}
                >
                  {cardInner}
                </Link>
              ) : (
                <Link
                  key={role}
                  to="/operations/$operationId/serve/$workspace"
                  params={{ operationId: meta.operationId, workspace: info.workspace }}
                  onClick={activateRole}
                  className={cardClass}
                >
                  {cardInner}
                </Link>
              );
            },
          )}
        </div>
      </section>
    </div>
  );
}