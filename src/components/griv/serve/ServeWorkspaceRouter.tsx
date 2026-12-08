import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useAccountWorkspace } from "@/lib/account/workspace";
import { templates } from "@/lib/sim/rebuild/model";
import { OperationWorkspace } from "@/components/griv/rebuild/Operation";
import { serveIdentity } from "@/lib/operations/identity";
import { accessibleWorkspacesForStaff } from "@/lib/serve/permissions";
import { Restricted } from "@/components/griv/rebuild/Shell";
import {
  ServeDomainError,
  useServeOperation,
  type ScenarioId,
  type ServeContextMeta,
  type ServeState,
  type ServeWorkspaceSlug,
} from "@/lib/serve";
import { ServeLayout } from "./ServeLayout";
import { SetupWorkspace } from "./SetupWorkspace";
import { WaiterWorkspace } from "./WaiterWorkspace";
import { BarWorkspace } from "./BarWorkspace";
import { KitchenWorkspace } from "./KitchenWorkspace";
import { CashierWorkspace } from "./CashierWorkspace";
import { FloorManagerWorkspace } from "./FloorManagerWorkspace";
import { InventoryWorkspace } from "./InventoryWorkspace";
import { GeneralManagerWorkspace } from "./GeneralManagerWorkspace";
import { FinanceWorkspace } from "./FinanceWorkspace";

const VALID_WORKSPACES: ServeWorkspaceSlug[] = [
  "setup",
  "floor",
  "bar",
  "kitchen",
  "cashier",
  "floor-manager",
  "inventory",
  "manager",
  "finance",
];

export function ServeWorkspaceRouter({
  operationId,
  workspace,
}: {
  operationId: string;
  workspace: string;
}) {
  const account = useAccountWorkspace();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const op = account.visibleOperations.find((o) => o.id === operationId);
  const loc = op ? account.locations.find((l) => l.id === op.location_id) : null;
  const biz = op ? account.businesses.find((b) => b.id === op.business_id) : null;

  const meta: ServeContextMeta = {
    operationId,
    operationName: op?.name ?? "Serve Operation",
    businessId: biz?.id ?? "",
    businessName: biz?.name ?? "Griv Business",
    locationId: loc?.id ?? "",
    locationName: loc?.name ?? "Location",
    currency: "NGN",
    merchant: true,
  };
  const ownerName = account.activeMembership?.display_name || "Operation Owner";
  const serveStore = useServeOperation(meta, ownerName);
  const currentState = serveIdentity({...serveStore.state, meta}, account.memberships, account.activeMembership?.user_id ?? "");
  const serve = { ...serveStore, state: currentState, mutate: (fn: (s: ServeState) => ServeState) => serveStore.mutate(() => fn(currentState)) };

  if (account.isLoading) {
    return <p className="py-12 text-sm text-muted-foreground">Loading Griv Serve workspace…</p>;
  }
  if (!op) return <Restricted />;

  const template = templates[op.category];
  if (template.product !== "serve") {
    return (
      <div className="space-y-4 py-10">
        <h1 className="text-xl font-semibold">This operation is not powered by Griv Serve</h1>
        <p className="text-sm text-muted-foreground">
          {op.name} uses {template.label}. Return to the operation overview to manage it.
        </p>
        <Button asChild variant="outline">
          <Link to="/operations/$operationId" params={{ operationId }}>
            Back to {op.name}
          </Link>
        </Button>
      </div>
    );
  }

  const slug: ServeWorkspaceSlug = VALID_WORKSPACES.includes(workspace as ServeWorkspaceSlug)
    ? (workspace as ServeWorkspaceSlug)
    : "floor";

  if (slug === "setup") return <OperationWorkspace operationId={operationId} section="setup" />;
  const allowed = accessibleWorkspacesForStaff(serve.state.staff.find(s => s.id === serve.state.activeStaffId), account.canManageBusiness);
  if (!allowed.includes(slug)) return <Restricted />;

  const handleMutate = (fn: (s: ServeState) => ServeState, okMsg: string) => {
    setError(null);
    setNotice(null);
    try {
      serve.mutate(fn);
      setNotice(okMsg);
    } catch (err) {
      if (err instanceof ServeDomainError || err instanceof Error) {
        setError(err.message);
      } else {
        setError("Action could not be completed.");
      }
    }
  };

  const handleLoadScenario = (scenario: ScenarioId, withVip = false) => {
    setError(null);
    serve.loadScenario(scenario, { withVipJourney: withVip });
    setNotice(`Loaded fictional ${scenario} setup into ${op.name}.`);
  };

  const handleReset = () => {
    setError(null);
    serve.reset();
    setNotice("Cleared local Serve data for this operation.");
  };

  return (
    <ServeLayout
      operationId={operationId}
      activeWorkspace={slug}
      state={serve.state}
      canManageBusiness={account.canManageBusiness}
      onSelectStaff={(id) => {
        setError(null);
        serve.setActiveStaffId(id);
      }}
      error={error}
      notice={notice}
      onDismissBanner={() => {
        setError(null);
        setNotice(null);
      }}
    >
      {slug === "floor" && <WaiterWorkspace state={serve.state} onMutate={handleMutate} />}
      {slug === "bar" && <BarWorkspace state={serve.state} onMutate={handleMutate} />}
      {slug === "kitchen" && <KitchenWorkspace state={serve.state} onMutate={handleMutate} />}
      {slug === "cashier" && <CashierWorkspace state={serve.state} onMutate={handleMutate} />}
      {slug === "floor-manager" && (
        <FloorManagerWorkspace state={serve.state} onMutate={handleMutate} />
      )}
      {slug === "inventory" && <InventoryWorkspace state={serve.state} onMutate={handleMutate} />}
      {slug === "manager" && (
        <GeneralManagerWorkspace state={serve.state} onMutate={handleMutate} />
      )}
      {slug === "finance" && <FinanceWorkspace state={serve.state} onMutate={handleMutate} />}
    </ServeLayout>
  );
}