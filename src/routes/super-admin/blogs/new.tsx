import { createFileRoute } from "@tanstack/react-router";

import { BlogEditorView } from "@/components/admin/blogs/BlogEditorView";

export type BlogNewSearch = {
  briefKeywordId?: string;
  title?: string;
  slug?: string;
  focusKeyword?: string;
  metaTitle?: string;
  metaDescription?: string;
  excerpt?: string;
  blogAi?: 1;
};

export const Route = createFileRoute("/super-admin/blogs/new")({
  validateSearch: (search: Record<string, unknown>): BlogNewSearch => ({
    briefKeywordId:
      typeof search.briefKeywordId === "string" ? search.briefKeywordId : undefined,
    title: typeof search.title === "string" ? search.title : undefined,
    slug: typeof search.slug === "string" ? search.slug : undefined,
    focusKeyword:
      typeof search.focusKeyword === "string" ? search.focusKeyword : undefined,
    metaTitle: typeof search.metaTitle === "string" ? search.metaTitle : undefined,
    metaDescription:
      typeof search.metaDescription === "string" ? search.metaDescription : undefined,
    excerpt: typeof search.excerpt === "string" ? search.excerpt : undefined,
    blogAi: search.blogAi === 1 || search.blogAi === "1" ? 1 : undefined,
  }),
  component: BlogNewRoute,
});

function BlogNewRoute() {
  const search = Route.useSearch();
  return <BlogEditorView initialBrief={search} />;
}
