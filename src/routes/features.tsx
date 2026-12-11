import { createFileRoute, Outlet } from "@tanstack/react-router";

import { MarketingShell } from "@/components/marketing/MarketingShell";
import "@/file-routes";

export const Route = createFileRoute("/features")({
  component: FeaturesLayout,
});

function FeaturesLayout() {
  return (
    <MarketingShell>
      <Outlet />
    </MarketingShell>
  );
}
