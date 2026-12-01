import { createFileRoute } from "@tanstack/react-router";
import { RetailSimulatorWorkspace } from "@/components/griv/retail/RetailSimulatorShell";
import { platformHead } from "@/lib/sim/rebuild/head";

const WORKSPACE_TITLES: Record<string, string> = {
  setup: "Griv Retail Setup · Simulator",
  cashier: "Retail Cashier POS · Griv Retail Simulator",
  "sales-floor": "Sales Associate · Griv Retail Simulator",
  replenishment: "Shelf Replenishment · Griv Retail Simulator",
  receiving: "Receiving & Stock Clerk · Griv Retail Simulator",
  supervisor: "Retail Supervisor · Griv Retail Simulator",
  manager: "Store Manager · Griv Retail Simulator",
  procurement: "Procurement & Category · Griv Retail Simulator",
  finance: "Retail Finance & Reconciliation · Griv Retail Simulator",
};

export const Route = createFileRoute("/retail/$workspace")({
  head: ({ params }) =>
    platformHead(
      WORKSPACE_TITLES[params.workspace] ?? "Griv Retail Workspace · Simulator",
      "Operate barcode checkout, shelf replenishment, receiving, procurement, supervision and finance in Griv Retail.",
    ),
  component: RetailSimulatorWorkspacePage,
});

function RetailSimulatorWorkspacePage() {
  const { workspace } = Route.useParams();
  return <RetailSimulatorWorkspace workspace={workspace} />;
}