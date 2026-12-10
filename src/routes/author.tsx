import { createFileRoute, Outlet } from "@tanstack/react-router";

import { MarketingShell } from "@/components/marketing/MarketingShell";
import "@/file-routes";

export const Route = createFileRoute("/author")({
  component: AuthorLayout,
});

function AuthorLayout() {
  return (
    <MarketingShell>
      <Outlet />
    </MarketingShell>
  );
}
