import { createFileRoute } from "@tanstack/react-router";
import { BusinessOnboardingWizard } from "@/components/griv/onboarding/BusinessOnboardingWizard";
import { platformHead } from "@/lib/sim/rebuild/head";

export const Route = createFileRoute("/businesses/new")({
  head: () =>
    platformHead(
      "Set up your business",
      "Configure your business structure, location, activities, payment preferences, and workspace in seven short steps.",
    ),
  component: BusinessOnboardingWizard,
});