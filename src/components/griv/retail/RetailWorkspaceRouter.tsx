import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useAccountWorkspace } from "@/lib/account/workspace";
import { templates } from "@/lib/sim/rebuild/model";
import { OperationWorkspace } from "@/components/griv/rebuild/Operation";
import { retailIdentity } from "@/lib/operations/identity";
import { accessibleRetailWorkspaces } from "@/lib/retail/permissions";
import { Restricted } from "@/components/griv/rebuild/Shell";
import {
  RetailDomainError,
  useRetailOperation,
  type RetailContextMeta,
  type RetailScenarioId,
  type RetailState,
  type RetailWorkspaceSlug,
} from "@/lib/retail";
import { RetailLayout } from "./RetailLayout";
import { RetailSetupWorkspace } from "./RetailSetupWorkspace";
import { RetailCashierWorkspace } from "./RetailCashierWorkspace";
import { SalesAssociateWorkspace } from "./SalesAssociateWorkspace";
import { ReplenishmentWorkspace } from "./ReplenishmentWorkspace";
import { ReceivingWorkspace } from "./ReceivingWorkspace";
import { SupervisorWorkspace } from "./SupervisorWorkspace";
import { StoreManagerWorkspace } from "./StoreManagerWorkspace";
import { ProcurementWorkspace } from "./ProcurementWorkspace";
import { RetailFinanceWorkspace } from "./RetailFinanceWorkspace";

const VALID_WORKSPACES: RetailWorkspaceSlug[] = [
  "setup",
  "cashier",
  "sales-floor",
  "replenishment",
  "receiving",
  "supervisor",
  "manager",
  "procurement",
  "finance",
];

export function RetailWorkspaceRouter({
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

  const meta: RetailContextMeta = {
    operationId,
    operationName: op?.name ?? "Retail Operation",
    businessId: biz?.id ?? "",
    businessName: biz?.name ?? "Griv Business",
    locationId: loc?.id ?? "",
    locationName: loc?.name ?? "Location",
    currency: "NGN",
    merchant: true,
  };
  const ownerName = account.activeMembership?.display_name || "Store Manager";
  const retailStore = useRetailOperation(meta, ownerName);
  const currentState = retailIdentity({...retailStore.state, meta}, account.memberships, account.activeMembership?.user_id ?? "");
  const retail = { ...retailStore, state: currentState, mutate: (fn: (s: RetailState) => RetailState) => retailStore.mutate(() => fn(currentState)) };

  if (account.isLoading) {
    return <p className="py-12 text-sm text-muted-foreground">Loading Griv Retail workspace…</p>;
  }
  if (!op) return <Restricted />;

  const template = templates[op.category];
  if (template.product !== "retail") {
    return (
      <div className="rounded-xl border bg-card p-6">
        <h1 className="text-xl font-semibold">{op.name} is not a Griv Retail operation</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Griv Retail powers Supermarket and Retail Store operations. Return to your operation page
          to open its assigned product.
        </p>
        <Button asChild className="mt-4" size="sm">
          <Link to="/operations/$operationId" params={{ operationId }}>
            Back to {op.name}
          </Link>
        </Button>
      </div>
    );
  }

  const slug: RetailWorkspaceSlug = VALID_WORKSPACES.includes(workspace as RetailWorkspaceSlug)
    ? (workspace as RetailWorkspaceSlug)
    : "cashier";

  if (slug === "setup") return <OperationWorkspace operationId={operationId} section="setup" />;
  const allowed = accessibleRetailWorkspaces(retail.state.staff.find(s => s.id === retail.state.activeStaffId), account.canManageBusiness);
  if (!allowed.includes(slug)) return <Restricted />;

  const handleMutate = (fn: (s: RetailState) => RetailState, okMsg: string) => {
    setError(null);
    setNotice(null);
    try {
      retail.mutate(fn);
      setNotice(okMsg);
    } catch (err) {
      setError(
        err instanceof RetailDomainError || err instanceof Error
          ? err.message
          : "Action could not be completed.",
      );
    }
  };

  const handleLoadScenario = (scenario: RetailScenarioId) => {
    setError(null);
    retail.loadScenario(scenario);
    setNotice(`Loaded fictional ${scenario} setup into ${op.name}.`);
  };

  const handleReset = () => {
    setError(null);
    retail.reset();
    setNotice("Cleared local Retail data for this operation.");
  };

  return (
    <RetailLayout
      operationId={operationId}
      activeWorkspace={slug}
      state={retail.state}
      canManageBusiness={account.canManageBusiness}
      onSelectStaff={(id) => {
        setError(null);
        retail.setActiveStaffId(id);
      }}
      error={error}
      notice={notice}
      onDismissBanner={() => {
        setError(null);
        setNotice(null);
      }}
    >
      {slug === "cashier" && <RetailCashierWorkspace state={retail.state} onMutate={handleMutate} />}
      {slug === "sales-floor" && <SalesAssociateWorkspace state={retail.state} onMutate={handleMutate} />}
      {slug === "replenishment" && <ReplenishmentWorkspace state={retail.state} onMutate={handleMutate} />}
      {slug === "receiving" && <ReceivingWorkspace state={retail.state} onMutate={handleMutate} />}
      {slug === "supervisor" && <SupervisorWorkspace state={retail.state} onMutate={handleMutate} />}
      {slug === "manager" && <StoreManagerWorkspace state={retail.state} onMutate={handleMutate} />}
      {slug === "procurement" && <ProcurementWorkspace state={retail.state} onMutate={handleMutate} />}
      {slug === "finance" && <RetailFinanceWorkspace state={retail.state} onMutate={handleMutate} />}
    </RetailLayout>
  );
}