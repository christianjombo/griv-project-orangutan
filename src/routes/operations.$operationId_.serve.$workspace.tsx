import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/griv/rebuild/Shell";
import { ServeWorkspaceRouter } from "@/components/griv/serve/ServeWorkspaceRouter";
import { platformHead } from "@/lib/sim/rebuild/head";

const WORKSPACE_TITLES: Record<string, string> = {
  setup: "Griv Serve Setup",
  floor: "Waiter & Floor Service · Griv Serve",
  bar: "Bar Operator · Griv Serve",
  kitchen: "Kitchen Display · Griv Serve",
  cashier: "Cashier & Billing · Griv Serve",
  "floor-manager": "Floor Manager · Griv Serve",
  inventory: "Inventory Manager · Griv Serve",
  manager: "General Manager · Griv Serve",
  finance: "Finance & Reconciliation · Griv Serve",
};

export const Route = createFileRoute("/operations/$operationId_/serve/$workspace")({
  head: ({ params }) =>
    platformHead(
      WORKSPACE_TITLES[params.workspace] ?? "Griv Serve Workspace",
      "Operate hospitality tables, orders, kitchen/bar fulfillment, billing, stock and finance in Griv Serve.",
    ),
  component: ServeWorkspaceRoutePage,
});

function ServeWorkspaceRoutePage() {
  const { operationId, workspace } = Route.useParams();
  return (
    <Shell>
      <ServeWorkspaceRouter operationId={operationId} workspace={workspace} />
    </Shell>
  );
}