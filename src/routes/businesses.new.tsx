import { createFileRoute } from "@tanstack/react-router";
import { BusinessOnboardingWizard } from "@/components/griv/onboarding/BusinessOnboardingWizard";
import { platformHead } from "@/lib/sim/rebuild/head";

export const Route = createFileRoute("/businesses/new")({
  head: () =>
    platformHead(
      "Set up your business",
      "Name your business, say what you run and where, and start working in four short steps.",
    ),
  component: BusinessOnboardingWizard,
});