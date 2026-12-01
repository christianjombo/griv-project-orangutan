import { createFileRoute } from "@tanstack/react-router";
import { ServeSimulatorHub } from "@/components/griv/serve/ServeSimulatorShell";
import { platformHead } from "@/lib/sim/rebuild/head";

export const Route = createFileRoute("/serve/")({
  head: () =>
    platformHead(
      "Griv Serve Simulator · Direct Role Access",
      "Test all eight Griv Serve hospitality role workspaces with the fictional Eni Stores setup without signing in.",
    ),
  component: ServeSimulatorHub,
});