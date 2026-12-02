import { createFileRoute } from "@tanstack/react-router";

import { BlogPostPage } from "@/components/marketing/blog/BlogPostPage";

type BlogSearch = {
  /** Only present for staff draft preview — never serialize preview=false on live URLs. */
  preview?: true;
};

export const Route = createFileRoute("/blog/$slug")({
  validateSearch: (search: Record<string, unknown>): BlogSearch => {
    const on =
      search.preview === true ||
      search.preview === 1 ||
      search.preview === "1" ||
      search.preview === "true";
    // Returning preview:false makes the router write ?preview=false into Live URLs.
    return on ? { preview: true } : {};
  },
  component: BlogPostRoute,
});

function BlogPostRoute() {
  const { slug } = Route.useParams();
  const { preview } = Route.useSearch();
  return <BlogPostPage slug={slug} preview={preview === true} />;
}
