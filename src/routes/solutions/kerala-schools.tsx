import { createFileRoute } from "@tanstack/react-router";

import { MarketingShell } from "@/components/marketing/MarketingShell";
import { PillarPage } from "@/components/marketing/pages/PillarPage";
import "@/file-routes";

export const Route = createFileRoute("/solutions/kerala-schools")({
  component: KeralaSchoolsPillarRoute,
});

function KeralaSchoolsPillarRoute() {
  return (
    <MarketingShell>
      <PillarPage page="keralaSchools" />
    </MarketingShell>
  );
}
