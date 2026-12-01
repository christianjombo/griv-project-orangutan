import { createFileRoute } from "@tanstack/react-router";
import { WelcomeScreen } from "@/components/griv/onboarding/WelcomeScreen";
import { platformHead } from "@/lib/sim/rebuild/head";

export const Route = createFileRoute("/account/welcome")({
  head: () =>
    platformHead(
      "Welcome to Griv",
      "Your account is set up. Start configuring your business now or explore your workspace first.",
    ),
  component: WelcomeScreen,
});