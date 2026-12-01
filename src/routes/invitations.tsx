import { createFileRoute } from "@tanstack/react-router";
import { InvitationsPage } from "@/components/griv/rebuild/InvitationsPage";
import { platformHead } from "@/lib/sim/rebuild/head";

export const Route = createFileRoute("/invitations")({
  head: () =>
    platformHead(
      "Team invitations",
      "Accept a Griv workspace invitation and open your assigned operations without registering a new business.",
    ),
  component: InvitationsPage,
});