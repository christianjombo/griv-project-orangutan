import { createFileRoute } from "@tanstack/react-router";
import { AccountWelcome } from "@/components/griv/rebuild/AccountWelcome";
import { platformHead } from "@/lib/sim/rebuild/head";

export const Route = createFileRoute("/account/welcome")({
  head: () =>
    platformHead(
      "Your Griv account",
      "Register your first business, add another business, or accept a team invitation under your Griv account.",
    ),
  component: AccountWelcome,
});