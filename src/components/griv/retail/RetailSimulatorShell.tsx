import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, LogIn, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  RETAIL_SIMULATOR_META,
  RetailDomainError,
  useRetailOperation,
  type RetailScenarioId,
  type RetailState,
  type RetailWorkspaceSlug,
} from "@/lib/retail";
import { RetailHome } from "./RetailHome";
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

function RetailSimulatorFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-card text-foreground">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-blackwood px-5 py-4 text-blackwood-foreground md:px-10">
        <div className="flex items-center gap-4">
          <Link to="/">
            <img src="/brand/primary.transparent.logo.png" alt="Griv" className="w-24" />
          </Link>
          <span className="rounded-md bg-blackwood-foreground/10 px-2.5 py-1 text-xs font-medium text-blackwood-foreground">
            Griv Retail Simulator · No sign-in required
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="text-blackwood-foreground hover:bg-blackwood-foreground/10 hover:text-blackwood-foreground"
          >
            <Link to="/serve">
              <UtensilsCrossed className="size-3.5" />
              Eni Serve
            </Link>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="text-blackwood-foreground hover:bg-blackwood-foreground/10 hover:text-blackwood-foreground"
          >
            <Link to="/">
              <ArrowLeft className="size-3.5" />
              Home
            </Link>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="text-blackwood-foreground hover:bg-blackwood-foreground/10 hover:text-blackwood-foreground"
          >
            <Link to="/auth" search={{ mode: "signin" }}>
              <LogIn className="size-3.5" />
              Sign in
            </Link>
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-[1560px] px-5 py-7 md:px-10 md:py-9">{children}</main>
    </div>
  );
}

export function RetailSimulatorHub() {
  return (
    <RetailSimulatorFrame>
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4 border-b pb-6">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
            DIRECT ACCESS · FICTIONAL ENI STORES SUPERMARKET
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">
            Griv Retail · Eni Supermarket
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Test all eight connected supermarket &amp; retail roles immediately without signing in.
            Stock balances are shared live with Eni Bar &amp; Lounge (Griv Serve) at Uyo Flagship.
          </p>
        </div>
        <Button asChild>
          <Link to="/retail/$workspace" params={{ workspace: "cashier" }}>
            Jump into Cashier POS
          </Link>
        </Button>
      </div>
      <RetailHome
        meta={RETAIL_SIMULATOR_META}
        ownerName="Idara Obot"
        canManageBusiness={true}
        routeMode="simulator"
        autoSeed="eni-supermarket"
      />
    </RetailSimulatorFrame>
  );
}

export function RetailSimulatorWorkspace({ workspace }: { workspace: string }) {
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const retail = useRetailOperation(RETAIL_SIMULATOR_META, "Idara Obot", "eni-supermarket");

  const slug: RetailWorkspaceSlug = VALID_WORKSPACES.includes(workspace as RetailWorkspaceSlug)
    ? (workspace as RetailWorkspaceSlug)
    : "cashier";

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
    setNotice(`Loaded fictional ${scenario} setup into the Retail simulator.`);
  };

  const handleReset = () => {
    setError(null);
    retail.reset();
    setNotice("Cleared local Retail simulator data.");
  };

  return (
    <RetailSimulatorFrame>
      <RetailLayout
        operationId={RETAIL_SIMULATOR_META.operationId}
        activeWorkspace={slug}
        state={retail.state}
        canManageBusiness={true}
        routeMode="simulator"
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
        {slug === "setup" && (
          <RetailSetupWorkspace
            state={retail.state}
            onMutate={handleMutate}
            onLoadScenario={handleLoadScenario}
            onReset={handleReset}
          />
        )}
        {slug === "cashier" && <RetailCashierWorkspace state={retail.state} onMutate={handleMutate} />}
        {slug === "sales-floor" && <SalesAssociateWorkspace state={retail.state} onMutate={handleMutate} />}
        {slug === "replenishment" && <ReplenishmentWorkspace state={retail.state} onMutate={handleMutate} />}
        {slug === "receiving" && <ReceivingWorkspace state={retail.state} onMutate={handleMutate} />}
        {slug === "supervisor" && <SupervisorWorkspace state={retail.state} onMutate={handleMutate} />}
        {slug === "manager" && <StoreManagerWorkspace state={retail.state} onMutate={handleMutate} />}
        {slug === "procurement" && <ProcurementWorkspace state={retail.state} onMutate={handleMutate} />}
        {slug === "finance" && <RetailFinanceWorkspace state={retail.state} onMutate={handleMutate} />}
      </RetailLayout>
    </RetailSimulatorFrame>
  );
}