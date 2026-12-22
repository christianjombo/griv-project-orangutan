import { createFileRoute } from "@tanstack/react-router";
import { fallback, zodValidator } from "@tanstack/zod-adapter";
import { z } from "zod";
import { Overview } from "@/components/griv/rebuild/Overview";
import { platformHead } from "@/lib/sim/rebuild/head";

const overviewSearch = z.object({
  biz: fallback(z.string().optional(), undefined),
  loc: fallback(z.string().optional(), undefined),
  op: fallback(z.string().optional(), undefined),
  view: fallback(z.string().optional(), undefined),
});

export const Route = createFileRoute("/workspace/")({
  validateSearch: zodValidator(overviewSearch),
  head: () =>
    platformHead(
      "Business overview",
      "Switch between your businesses, locations and operations and see recorded activity for each.",
    ),
  component: OverviewPage,
});

function OverviewPage() {
  const search = Route.useSearch();
  return <Overview search={search} />;
}
