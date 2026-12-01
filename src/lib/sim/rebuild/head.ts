export function platformHead(title: string, description: string) {
  return {
    meta: [
      { title: `${title} — Griv` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} — Griv` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
