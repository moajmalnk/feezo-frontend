import { createFileRoute } from "@tanstack/react-router";

import { MarketingShell } from "@/components/marketing/MarketingShell";
import { FeeReminderGeneratorPage } from "@/components/marketing/pages/FeeReminderGeneratorPage";
import "@/file-routes";

export const Route = createFileRoute("/tools/fee-reminder-generator")({
  component: FeeReminderGeneratorRoute,
});

function FeeReminderGeneratorRoute() {
  return (
    <MarketingShell>
      <FeeReminderGeneratorPage />
    </MarketingShell>
  );
}
