import { createFileRoute } from "@tanstack/react-router";
import { Register } from "@/components/griv/rebuild/Register";
import { platformHead } from "@/lib/sim/rebuild/head";
export const Route = createFileRoute("/register")({
  head: () =>
    platformHead(
      "Create your business",
      "Start an isolated Griv training profile, register your business and configure your first operation.",
    ),
  component: Register,
});
