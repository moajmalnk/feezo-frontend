import { createFileRoute } from "@tanstack/react-router";

import { ComparePage } from "@/components/marketing/ComparePage";
import "@/file-routes";

export const Route = createFileRoute("/compare/$slug")({
  component: CompareSlugRoute,
});

function CompareSlugRoute() {
  const { slug } = Route.useParams();
  return <ComparePage slug={slug} />;
}
