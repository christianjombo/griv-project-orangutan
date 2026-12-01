import { createFileRoute } from "@tanstack/react-router";
import { BusinessRegistration } from "@/components/griv/rebuild/BusinessRegistration";
import { platformHead } from "@/lib/sim/rebuild/head";

export const Route = createFileRoute("/businesses/new")({
  head: () =>
    platformHead(
      "Register a business",
      "Register a business under your authenticated Griv account with dynamic category, legal form, and jurisdiction requirements.",
    ),
  component: BusinessRegistration,
});