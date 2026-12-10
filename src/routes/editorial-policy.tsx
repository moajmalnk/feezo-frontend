import { createFileRoute } from "@tanstack/react-router";

import { MarketingShell } from "@/components/marketing/MarketingShell";
import { TrustPage } from "@/components/marketing/pages/TrustPage";
import "@/file-routes";

export const Route = createFileRoute("/editorial-policy")({
  component: EditorialPolicyRoute,
});

function EditorialPolicyRoute() {
  return (
    <MarketingShell>
      <TrustPage page="editorialPolicy" />
    </MarketingShell>
  );
}
