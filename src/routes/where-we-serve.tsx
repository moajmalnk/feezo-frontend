import { createFileRoute } from "@tanstack/react-router";

import { MarketingShell } from "@/components/marketing/MarketingShell";
import { WhereWeServePage } from "@/components/marketing/pages/WhereWeServePage";
import "@/file-routes";

export const Route = createFileRoute("/where-we-serve")({
  component: WhereWeServeRoute,
});

function WhereWeServeRoute() {
  return (
    <MarketingShell>
      <WhereWeServePage />
    </MarketingShell>
  );
}
