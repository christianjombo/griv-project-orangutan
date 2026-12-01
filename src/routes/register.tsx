import { createFileRoute } from "@tanstack/react-router";
import { RegisterHub } from "@/components/griv/rebuild/RegisterHub";
import { platformHead } from "@/lib/sim/rebuild/head";
export const Route = createFileRoute("/register")({
  head: () =>
    platformHead(
      "Get started with Griv",
      "Choose between creating a Griv account, registering a business under your account, or exploring Griv with fictional Demo data.",
    ),
  component: RegisterHub,
});
