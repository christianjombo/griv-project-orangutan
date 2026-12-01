import { createFileRoute } from "@tanstack/react-router";
import { CardDetailPage } from "@/components/griv/pages/cards/CardDetailPage";
export const Route = createFileRoute("/cards/$cardId")({
  head: ({ params }) => ({ meta: [
    { title: `Card ${params.cardId} — Griv legacy workspace` },
    { name: "description", content: "Review this retained Nova Retail simulated card and its activity." },
    { property: "og:title", content: `Card ${params.cardId} — Griv legacy workspace` },
    { property: "og:description", content: "Review this retained Nova Retail simulated card and its activity." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: CardDetailPage,
});
