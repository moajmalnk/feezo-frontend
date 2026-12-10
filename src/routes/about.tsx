import { createFileRoute } from "@tanstack/react-router";

import { MarketingShell } from "@/components/marketing/MarketingShell";
import { TrustPage } from "@/components/marketing/pages/TrustPage";
import "@/file-routes";

export const Route = createFileRoute("/about")({
  component: AboutRoute,
});

function AboutRoute() {
  return (
    <MarketingShell>
      <TrustPage page="about" />
    </MarketingShell>
  );
}
