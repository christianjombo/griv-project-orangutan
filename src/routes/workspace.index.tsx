import { createFileRoute } from "@tanstack/react-router";
import { Overview } from "@/components/griv/rebuild/Overview";
import { platformHead } from "@/lib/sim/rebuild/head";
export const Route = createFileRoute("/workspace/")({
  head: () =>
    platformHead(
      "Business overview",
      "Manage your registered Griv business operations, setup progress, and verification requirements.",
    ),
  component: Overview,
});
