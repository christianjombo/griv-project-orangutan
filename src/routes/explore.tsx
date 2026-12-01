import { createFileRoute } from "@tanstack/react-router";
import { Register } from "@/components/griv/rebuild/Register";
import { platformHead } from "@/lib/sim/rebuild/head";

export const Route = createFileRoute("/explore")({
  head: () =>
    platformHead(
      "Griv Demo environment",
      "Griv Demo runs separately from Griv Production. Sign in or create a Griv account to register a business.",
    ),
  component: Register,
});