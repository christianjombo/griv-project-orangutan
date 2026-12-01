import { createFileRoute } from "@tanstack/react-router";
import { Compliance } from "@/components/griv/rebuild/Compliance";
import { platformHead } from "@/lib/sim/rebuild/head";
export const Route = createFileRoute("/workspace/compliance")({
  head: () =>
    platformHead(
      "Compliance & verification",
      "Keep business verification, operation eligibility and capability reviews distinct.",
    ),
  component: Compliance,
});
