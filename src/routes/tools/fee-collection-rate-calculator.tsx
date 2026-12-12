import { createFileRoute } from "@tanstack/react-router";

import { MarketingShell } from "@/components/marketing/MarketingShell";
import { FeeCollectionRateCalculatorPage } from "@/components/marketing/pages/FeeCollectionRateCalculatorPage";
import "@/file-routes";

export const Route = createFileRoute("/tools/fee-collection-rate-calculator")({
  component: FeeCollectionRateRoute,
});

function FeeCollectionRateRoute() {
  return (
    <MarketingShell>
      <FeeCollectionRateCalculatorPage />
    </MarketingShell>
  );
}
