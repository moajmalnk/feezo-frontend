import { createFileRoute, Outlet } from "@tanstack/react-router";

import { MarketingShell } from "@/components/marketing/MarketingShell";
import "@/file-routes";

export const Route = createFileRoute("/compare")({
  component: CompareLayout,
});

function CompareLayout() {
  return (
    <MarketingShell>
      <Outlet />
    </MarketingShell>
  );
}
