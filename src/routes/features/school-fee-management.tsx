import { createFileRoute } from "@tanstack/react-router";

import { PillarPage } from "@/components/marketing/pages/PillarPage";
import "@/file-routes";

export const Route = createFileRoute("/features/school-fee-management")({
  component: SchoolFeeManagementPillarRoute,
});

function SchoolFeeManagementPillarRoute() {
  return <PillarPage page="schoolFeeManagement" />;
}
