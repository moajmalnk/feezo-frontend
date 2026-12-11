import { createFileRoute } from "@tanstack/react-router";

import { PillarPage } from "@/components/marketing/pages/PillarPage";
import "@/file-routes";

export const Route = createFileRoute("/features/school-accounting")({
  component: SchoolAccountingPillarRoute,
});

function SchoolAccountingPillarRoute() {
  return <PillarPage page="schoolAccounting" />;
}
