import { createFileRoute } from "@tanstack/react-router";

import { BlogIndexPage } from "@/components/marketing/blog/BlogIndexPage";

type BlogIndexSearch = { q?: string };

export const Route = createFileRoute("/blog/")({
  validateSearch: (search: Record<string, unknown>): BlogIndexSearch => {
    const q = typeof search.q === "string" ? search.q.trim().slice(0, 120) : "";
    return q ? { q } : {};
  },
  component: BlogIndexRoute,
});

function BlogIndexRoute() {
  const { q } = Route.useSearch();
  return <BlogIndexPage key={q ?? ""} initialQuery={q ?? ""} />;
}
