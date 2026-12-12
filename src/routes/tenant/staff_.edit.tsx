import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

import { WorkspacePending } from "@/components/workspace/WorkspacePending";
import { useRequirePermission } from "@/hooks/useRequirePermission";

const StaffEditPage = lazy(() =>
  import("@/components/school/StaffEditPage").then((m) => ({ default: m.StaffEditPage })),
);

type EditSearch = { id?: string };

export const Route = createFileRoute("/tenant/staff_/edit")({
  validateSearch: (search: Record<string, unknown>): EditSearch => ({
    id: typeof search.id === "string" && search.id.length > 0 ? search.id : undefined,
  }),
  component: EditStaffRoute,
  pendingComponent: () => <WorkspacePending label="Opening staff editor…" />,
});

function EditStaffRoute() {
  useRequirePermission("staff");
  return (
    <Suspense fallback={<WorkspacePending label="Opening staff editor…" />}>
      <StaffEditPage />
    </Suspense>
  );
}
