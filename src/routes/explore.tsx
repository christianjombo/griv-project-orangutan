import { createFileRoute } from "@tanstack/react-router";
import { Register } from "@/components/griv/rebuild/Register";
import { platformHead } from "@/lib/sim/rebuild/head";

export const Route = createFileRoute("/explore")({
  head: () =>
    platformHead(
      "Explore Griv (Demo / Training)",
      "Try Griv with an isolated fictional training profile and fictional business setup. No real account or production service is created.",
    ),
  component: Register,
});