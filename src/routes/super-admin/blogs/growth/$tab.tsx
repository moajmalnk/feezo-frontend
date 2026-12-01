import "@/file-routes";
import { createFileRoute, redirect } from "@tanstack/react-router";

import { isGrowthTab } from "@/components/admin/blogs/BlogSeoGrowthView";

export const Route = createFileRoute("/super-admin/blogs/growth/$tab")({
  beforeLoad: ({ params }) => {
    if (!isGrowthTab(params.tab)) {
      throw redirect({ href: "/super-admin/blogs/growth/overview" });
    }
  },
  // Layout renders BlogSeoGrowthView so tab switches keep shared state.
  component: () => null,
});
