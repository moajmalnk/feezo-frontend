import { createFileRoute, Outlet } from "@tanstack/react-router";

import { MarketingShell } from "@/components/marketing/MarketingShell";
import "@/file-routes";

export const Route = createFileRoute("/solutions")({
  component: SolutionsLayout,
});

function SolutionsLayout() {
  return (
    <MarketingShell>
      <Outlet />
    </MarketingShell>
  );
}
