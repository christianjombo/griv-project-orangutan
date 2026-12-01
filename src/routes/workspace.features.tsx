import { createFileRoute } from "@tanstack/react-router";
import { Features } from "@/components/griv/rebuild/Features";
import { platformHead } from "@/lib/sim/rebuild/head";
export const Route = createFileRoute("/workspace/features")({
  head: () =>
    platformHead(
      "Business features",
      "Request shared capabilities and review eligibility requirements for your Griv business.",
    ),
  component: Features,
});
