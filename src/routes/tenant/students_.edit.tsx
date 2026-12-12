import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

import { WorkspacePending } from "@/components/workspace/WorkspacePending";
import { useRequirePermission } from "@/hooks/useRequirePermission";

const StudentEditPage = lazy(() =>
  import("@/components/school/StudentEditPage").then((m) => ({ default: m.StudentEditPage })),
);

type EditSearch = { id?: string };

export const Route = createFileRoute("/tenant/students_/edit")({
  validateSearch: (search: Record<string, unknown>): EditSearch => ({
    id: typeof search.id === "string" && search.id.length > 0 ? search.id : undefined,
  }),
  component: EditStudentRoute,
  pendingComponent: () => <WorkspacePending label="Opening student editor…" />,
});

function EditStudentRoute() {
  useRequirePermission("students");
  return (
    <Suspense fallback={<WorkspacePending label="Opening student editor…" />}>
      <StudentEditPage />
    </Suspense>
  );
}
