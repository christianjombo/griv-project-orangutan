import { createFileRoute } from "@tanstack/react-router";
import { CardsPage } from "@/components/griv/pages/cards/CardsPage";
export const Route = createFileRoute("/cards/")({
  head: () => ({ meta: [
    { title: "Cards — Griv legacy workspace" },
    { name: "description", content: "Review Nova Retail's retained simulated cards and card activity." },
    { property: "og:title", content: "Cards — Griv legacy workspace" },
    { property: "og:description", content: "Review Nova Retail's retained simulated cards and card activity." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: CardsPage,
});
