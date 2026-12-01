import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/griv/rebuild/Shell";
import { RetailWorkspaceRouter } from "@/components/griv/retail/RetailWorkspaceRouter";
import { platformHead } from "@/lib/sim/rebuild/head";

const WORKSPACE_TITLES: Record<string, string> = {
  setup: "Griv Retail Setup",
  cashier: "Retail Cashier POS · Griv Retail",
  "sales-floor": "Sales Associate · Griv Retail",
  replenishment: "Shelf Replenishment · Griv Retail",
  receiving: "Receiving & Stock Clerk · Griv Retail",
  supervisor: "Retail Supervisor · Griv Retail",
  manager: "Store Manager · Griv Retail",
  procurement: "Procurement & Category · Griv Retail",
  finance: "Retail Finance & Reconciliation · Griv Retail",
};

export const Route = createFileRoute("/operations/$operationId_/retail/$workspace")({
  head: ({ params }) =>
    platformHead(
      WORKSPACE_TITLES[params.workspace] ?? "Griv Retail Workspace",
      "Operate barcode checkout, receiving, shelf replenishment, procurement, supervision and finance in Griv Retail.",
    ),
  component: RetailWorkspaceRoutePage,
});

function RetailWorkspaceRoutePage() {
  const { operationId, workspace } = Route.useParams();
  return (
    <Shell>
      <RetailWorkspaceRouter operationId={operationId} workspace={workspace} />
    </Shell>
  );
}