import "@/file-routes";
import { createFileRoute } from "@tanstack/react-router";

import { BlogSeoChecksView } from "@/components/admin/blogs/BlogSeoChecksView";

export const Route = createFileRoute("/super-admin/blogs/seo")({
  component: BlogSeoChecksView,
});
