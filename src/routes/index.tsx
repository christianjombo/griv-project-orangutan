import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/griv/rebuild/Shell";
import { Overview } from "@/components/griv/rebuild/Overview";
import { GetStartedScreen } from "@/components/griv/onboarding/GetStartedScreen";
import { useAccountSession } from "@/lib/account/auth";
import { platformHead } from "@/lib/sim/rebuild/head";

export const Route = createFileRoute("/")({
  head: () =>
    platformHead(
      "Your business, working together",
      "Griv unifies business operations, teams, setup, and shared capabilities in one production workspace.",
    ),
  component: HomeRoute,
});

function HomeRoute() {
  const { data: session, isLoading } = useAccountSession();
  if (isLoading) {
    return (
      <div className="grid min-h-screen place-items-center bg-card text-sm text-muted-foreground">
        Loading Griv…
      </div>
    );
  }
  if (session?.user) {
    return (
      <Shell>
        <Overview />
      </Shell>
    );
  }
  return <GetStartedScreen initialMode="signup" />;
}
