import { createFileRoute } from "@tanstack/react-router";
import { RetailSimulatorHub } from "@/components/griv/retail/RetailSimulatorShell";
import { platformHead } from "@/lib/sim/rebuild/head";

export const Route = createFileRoute("/retail/")({
  head: () =>
    platformHead(
      "Griv Retail Simulator · Eight Connected Roles",
      "Test all eight Griv Retail supermarket role workspaces with Eni Stores shared stock without signing in.",
    ),
  component: RetailSimulatorHub,
});