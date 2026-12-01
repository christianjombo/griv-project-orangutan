import { createFileRoute } from "@tanstack/react-router";
import { Overview } from "@/components/griv/rebuild/Overview";
import { platformHead } from "@/lib/sim/rebuild/head";
export const Route = createFileRoute("/workspace/")({
  head: () =>
    platformHead(
      "Business overview",
      "Manage your Griv operations, setup progress and business essentials in an isolated training workspace.",
    ),
  component: Overview,
});
