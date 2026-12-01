import { createFileRoute } from "@tanstack/react-router";
import { ServeSimulatorWorkspace } from "@/components/griv/serve/ServeSimulatorShell";
import { platformHead } from "@/lib/sim/rebuild/head";

const WORKSPACE_TITLES: Record<string, string> = {
  setup: "Griv Serve Setup · Simulator",
  floor: "Waiter & Floor Service · Griv Serve Simulator",
  bar: "Bar Operator · Griv Serve Simulator",
  kitchen: "Kitchen Display · Griv Serve Simulator",
  cashier: "Cashier & Billing · Griv Serve Simulator",
  "floor-manager": "Floor Manager · Griv Serve Simulator",
  inventory: "Inventory Manager · Griv Serve Simulator",
  manager: "General Manager · Griv Serve Simulator",
  finance: "Finance & Reconciliation · Griv Serve Simulator",
};

export const Route = createFileRoute("/serve/$workspace")({
  head: ({ params }) =>
    platformHead(
      WORKSPACE_TITLES[params.workspace] ?? "Griv Serve Workspace · Simulator",
      "Operate hospitality tables, orders, kitchen/bar fulfillment, billing, stock and finance in the Griv Serve simulator.",
    ),
  component: ServeSimulatorWorkspacePage,
});

function ServeSimulatorWorkspacePage() {
  const { workspace } = Route.useParams();
  return <ServeSimulatorWorkspace workspace={workspace} />;
}