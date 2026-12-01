import { createFileRoute } from "@tanstack/react-router";
import { Workforce } from "@/components/griv/rebuild/Workforce";
import { platformHead } from "@/lib/sim/rebuild/head";
export const Route = createFileRoute("/workspace/workforce")({
  head: () =>
    platformHead(
      "People & access",
      "Manage fictional staff invitations and operation-scoped training assignments.",
    ),
  component: Workforce,
});
