import { createFileRoute } from "@tanstack/react-router";
import { Workforce } from "@/components/griv/rebuild/Workforce";
import { platformHead } from "@/lib/sim/rebuild/head";
export const Route = createFileRoute("/workspace/workforce")({
  head: () =>
    platformHead(
      "People & access",
      "Manage team memberships and operation-scoped invitations for your Griv business.",
    ),
  component: Workforce,
});
