import { createFileRoute } from "@tanstack/react-router";
import { RegisterHub } from "@/components/griv/rebuild/RegisterHub";
import { platformHead } from "@/lib/sim/rebuild/head";
export const Route = createFileRoute("/register")({
  head: () =>
    platformHead(
      "Get started with Griv",
      "Create a Griv account, register a business under your account, or accept a team invitation.",
    ),
  component: RegisterHub,
});
