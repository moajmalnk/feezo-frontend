import "@/file-routes";
import { createFileRoute, Outlet, redirect, useRouterState } from "@tanstack/react-router";

import { BlogSeoGrowthView } from "@/components/admin/blogs/BlogSeoGrowthView";
import { isGrowthTab, type GrowthTab } from "@/components/admin/blogs/growthTabs";

export const Route = createFileRoute("/super-admin/blogs/growth")({
  beforeLoad: ({ location }) => {
    const path = location.pathname.replace(/\/+$/, "") || "/";
    if (path === "/super-admin/blogs/growth") {
      throw redirect({ href: "/super-admin/blogs/growth/overview" });
    }
  },
  component: GrowthLayout,
});

function GrowthLayout() {
  // Avoid typed useParams({ from: ".../$tab" }) — routeTree.gen.ts is @ts-nocheck
  // and the IDE union often lags nested growth routes.
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const segment = pathname.replace(/\/+$/, "").split("/").pop() ?? "";
  const tab = isGrowthTab(segment) ? (segment as GrowthTab) : null;

  if (tab) {
    return <BlogSeoGrowthView tab={tab} />;
  }

  return <Outlet />;
}
