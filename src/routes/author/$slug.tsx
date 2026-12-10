import { createFileRoute } from "@tanstack/react-router";

import { AuthorPage } from "@/components/marketing/blog/AuthorPage";
import "@/file-routes";

export const Route = createFileRoute("/author/$slug")({
  component: AuthorRoute,
});

function AuthorRoute() {
  const { slug } = Route.useParams();
  return <AuthorPage slug={slug} />;
}
