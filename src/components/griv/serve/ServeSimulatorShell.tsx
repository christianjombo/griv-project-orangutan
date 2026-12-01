import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  SERVE_SIMULATOR_META,
  ServeDomainError,
  useServeOperation,
  type ScenarioId,
  type ServeAutoSeed,
  type ServeState,
  type ServeWorkspaceSlug,
} from "@/lib/serve";
import { ServeHome } from "./ServeHome";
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

const SIMULATOR_AUTO_SEED: ServeAutoSeed = {
  scenario: "eni-stores",
  withVipJourney: true,
};

function SimulatorFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-card text-foreground">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-blackwood px-5 py-4 text-blackwood-foreground md:px-10">
        <div className="flex items-center gap-4">
          <Link to="/">
            <img src="/brand/primary.transparent.logo.png" alt="Griv" className="w-24" />
          </Link>
          <span className="rounded-md bg-blackwood-foreground/10 px-2.5 py-1 text-xs font-medium text-blackwood-foreground">
            Griv Serve Simulator · No sign-in required
          </span>
        </div>
        <div className="flex items-center gap-2">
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

export function ServeSimulatorHub() {
  return (
    <SimulatorFrame>
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4 border-b pb-6">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
            DIRECT ACCESS · FICTIONAL ENI STORES SETUP
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">
            Griv Serve · Eni Bar &amp; Lounge
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Test all eight connected hospitality roles immediately without creating an account.
            Changes stay in this browser and are isolated from production businesses.
          </p>
        </div>
        <Button asChild>
          <Link to="/serve/$workspace" params={{ workspace: "floor" }}>
            Jump into Floor workspace
          </Link>
        </Button>
      </div>
      <ServeHome
        meta={SERVE_SIMULATOR_META}
        ownerName="Idara Obot"
        canManageBusiness={true}
        routeMode="simulator"
        autoSeed={SIMULATOR_AUTO_SEED}
      />
    </SimulatorFrame>
  );
}

export function ServeSimulatorWorkspace({ workspace }: { workspace: string }) {
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const serve = useServeOperation(SERVE_SIMULATOR_META, "Idara Obot", SIMULATOR_AUTO_SEED);

  const slug: ServeWorkspaceSlug = VALID_WORKSPACES.includes(workspace as ServeWorkspaceSlug)
    ? (workspace as ServeWorkspaceSlug)
    : "floor";

  const handleMutate = (fn: (s: ServeState) => ServeState, okMsg: string) => {
    setError(null);
    setNotice(null);
    try {
      serve.mutate(fn);
      setNotice(okMsg);
    } catch (err) {
      setError(
        err instanceof ServeDomainError || err instanceof Error
          ? err.message
          : "Action could not be completed.",
      );
    }
  };

  const handleLoadScenario = (scenario: ScenarioId, withVip = false) => {
    setError(null);
    serve.loadScenario(scenario, { withVipJourney: withVip });
    setNotice(`Loaded fictional ${scenario} setup into the Serve simulator.`);
  };

  const handleReset = () => {
    setError(null);
    serve.reset();
    setNotice("Cleared local Serve simulator data.");
  };

  return (
    <SimulatorFrame>
      <ServeLayout
        operationId={SERVE_SIMULATOR_META.operationId}
        activeWorkspace={slug}
        state={serve.state}
        canManageBusiness={true}
        routeMode="simulator"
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
        {slug === "setup" && (
          <SetupWorkspace
            state={serve.state}
            onMutate={handleMutate}
            onLoadScenario={handleLoadScenario}
            onReset={handleReset}
          />
        )}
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
    </SimulatorFrame>
  );
}