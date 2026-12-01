import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/griv/rebuild/Shell";
import { Overview } from "@/components/griv/rebuild/Overview";
import { platformHead } from "@/lib/sim/rebuild/head";
export const Route = createFileRoute("/")({
  head: () =>
    platformHead(
      "Your business, working together",
      "Griv unifies business operations, teams, setup and shared capabilities in one contextual workspace.",
    ),
  component: () => (
    <Shell>
      <Overview />
    </Shell>
  ),
});
