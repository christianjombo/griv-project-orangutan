import { createFileRoute } from "@tanstack/react-router";
import { VerifyEmailScreen } from "@/components/griv/onboarding/VerifyEmailScreen";
import { platformHead } from "@/lib/sim/rebuild/head";

type VerifySearch = { email?: string };

export const Route = createFileRoute("/verify")({
  validateSearch: (search: Record<string, unknown>): VerifySearch => ({
    ...(typeof search["email"] === "string" ? { email: search["email"] } : {}),
  }),
  head: () =>
    platformHead(
      "Verify your email",
      "Enter the 6-digit verification code sent to your email to secure your Griv account.",
    ),
  component: Verify,
});

function Verify() {
  const { email } = Route.useSearch();
  return <VerifyEmailScreen {...(email ? { initialEmail: email } : {})} />;
}
