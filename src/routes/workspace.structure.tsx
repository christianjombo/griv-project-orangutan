import { createFileRoute } from "@tanstack/react-router";
import { Structure } from "@/components/griv/rebuild/Structure";
import { platformHead } from "@/lib/sim/rebuild/head";
export const Route = createFileRoute("/workspace/structure")({
  head: () =>
    platformHead(
      "Business structure",
      "Manage organizations, businesses, locations, operations, zones and stations.",
    ),
  component: Structure,
});
