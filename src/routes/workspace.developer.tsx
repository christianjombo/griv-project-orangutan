import { createFileRoute } from "@tanstack/react-router";
import { Developer } from "@/components/griv/rebuild/Developer";
import { platformHead } from "@/lib/sim/rebuild/head";
export const Route = createFileRoute("/workspace/developer")({
  head: () =>
    platformHead(
      "Developer platform",
      "Request specific API capabilities with separate sandbox and Live eligibility boundaries.",
    ),
  component: Developer,
});
