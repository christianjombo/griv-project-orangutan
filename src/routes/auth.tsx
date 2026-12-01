import { createFileRoute } from "@tanstack/react-router";
import { GetStartedScreen } from "@/components/griv/onboarding/GetStartedScreen";
import { platformHead } from "@/lib/sim/rebuild/head";

type AuthSearch = {
  mode?: "signup" | "signin" | "forgot";
  redirect?: string;
};

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): AuthSearch => {
    const rawMode = search["mode"];
    const mode =
      rawMode === "signin" || rawMode === "forgot" || rawMode === "signup"
        ? rawMode
        : undefined;
    const redirect = typeof search["redirect"] === "string" ? search["redirect"] : undefined;
    return {
      ...(mode ? { mode } : {}),
      ...(redirect ? { redirect } : {}),
    };
  },
  head: () =>
    platformHead(
      "Create a Griv account or sign in",
      "Sign up or sign in with your personal Griv identity to register businesses or accept team invitations.",
    ),
  component: AuthRouteComponent,
});

function AuthRouteComponent() {
  const { mode, redirect } = Route.useSearch();
  return (
    <GetStartedScreen
      initialMode={mode === "signin" ? "signin" : "signup"}
      {...(redirect ? { redirectTo: redirect } : {})}
    />
  );
}