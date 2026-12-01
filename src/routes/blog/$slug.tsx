import { createFileRoute } from "@tanstack/react-router";

import { BlogPostPage } from "@/components/marketing/blog/BlogPostPage";

export const Route = createFileRoute("/blog/$slug")({
  validateSearch: (search: Record<string, unknown>) => ({
    preview:
      search.preview === true ||
      search.preview === 1 ||
      search.preview === "1" ||
      search.preview === "true",
  }),
  component: BlogPostRoute,
});

function BlogPostRoute() {
  const { slug } = Route.useParams();
  const { preview } = Route.useSearch();
  return <BlogPostPage slug={slug} preview={Boolean(preview)} />;
}
