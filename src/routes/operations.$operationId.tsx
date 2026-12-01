import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/griv/rebuild/Shell";
import { OperationWorkspace } from "@/components/griv/rebuild/Operation";
import { platformHead } from "@/lib/sim/rebuild/head";
export const Route = createFileRoute("/operations/$operationId")({
  head: ({ params }) =>
    platformHead(
      `Operation ${params.operationId}`,
      "Configure operation-specific setup and operating context in your Griv workspace.",
    ),
  component: OperationPage,
});
function OperationPage() {
  const { operationId } = Route.useParams();
  return (
    <Shell>
      <OperationWorkspace operationId={operationId} />
    </Shell>
  );
}
