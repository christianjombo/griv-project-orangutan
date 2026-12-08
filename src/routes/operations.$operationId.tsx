import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/griv/rebuild/Shell";
import { OperationWorkspace } from "@/components/griv/rebuild/Operation";
import { platformHead } from "@/lib/sim/rebuild/head";
export const Route = createFileRoute("/operations/$operationId")({
  validateSearch: (search: Record<string, unknown>): { section?: "overview" | "setup" | "operations" | "team" | "reports" } => ({ section: ["overview", "setup", "operations", "team", "reports"].includes(String(search["section"])) ? search["section"] as "overview" | "setup" | "operations" | "team" | "reports" : "overview" }),
  head: ({ params }) =>
    platformHead(
      `Operation ${params.operationId}`,
      "Configure operation-specific setup and operating context in your Griv workspace.",
    ),
  component: OperationPage,
});
function OperationPage() {
  const { operationId } = Route.useParams();
  const { section } = Route.useSearch();
  return (
    <Shell>
      <OperationWorkspace operationId={operationId} section={section ?? "overview"} />
    </Shell>
  );
}
