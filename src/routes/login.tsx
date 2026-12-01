import { createFileRoute } from "@tanstack/react-router";
import { GetStartedScreen } from "@/components/griv/onboarding/GetStartedScreen";
import { platformHead } from "@/lib/sim/rebuild/head";

export const Route = createFileRoute("/login")({
  head: () =>
    platformHead(
      "Log in",
      "Log in to your Griv account to manage your businesses and operations from one place.",
    ),
  component: Login,
});

function Login() {
  return <GetStartedScreen initialMode="signin" />;
}
