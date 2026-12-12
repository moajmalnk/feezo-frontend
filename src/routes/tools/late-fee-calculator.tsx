import { createFileRoute } from "@tanstack/react-router";

import { MarketingShell } from "@/components/marketing/MarketingShell";
import { LateFeeCalculatorPage } from "@/components/marketing/pages/LateFeeCalculatorPage";
import "@/file-routes";

export const Route = createFileRoute("/tools/late-fee-calculator")({
  component: LateFeeCalculatorRoute,
});

function LateFeeCalculatorRoute() {
  return (
    <MarketingShell>
      <LateFeeCalculatorPage />
    </MarketingShell>
  );
}
