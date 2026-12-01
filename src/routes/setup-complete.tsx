import { createFileRoute } from "@tanstack/react-router";
import { SetupCompleteScreen } from "@/components/griv/onboarding/SetupCompleteScreen";
import { platformHead } from "@/lib/sim/rebuild/head";

type SetupCompleteSearch = { businessId?: string };

export const Route = createFileRoute("/setup-complete")({
  validateSearch: (search: Record<string, unknown>): SetupCompleteSearch => ({
    ...(typeof search["businessId"] === "string" ? { businessId: search["businessId"] } : {}),
  }),
  head: () =>
    platformHead(
      "Business created",
      "Your business is ready for setup. Choose an operation to configure first.",
    ),
  component: Done,
});

function Done() {
  const { businessId } = Route.useSearch();
  return <SetupCompleteScreen {...(businessId ? { businessId } : {})} />;
}
