import { createFileRoute } from "@tanstack/react-router";
import { GetStartedScreen } from "@/components/griv/onboarding/GetStartedScreen";
import { platformHead } from "@/lib/sim/rebuild/head";
export const Route = createFileRoute("/register")({
  head: () =>
    platformHead(
      "Get started with Griv",
      "Create your Griv account and manage your businesses from one place.",
    ),
  component: () => <GetStartedScreen initialMode="signup" />,
});
