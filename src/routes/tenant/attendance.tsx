import { lazy, Suspense, useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { WorkspacePending } from "@/components/workspace/WorkspacePending";
import { attendanceTabFromSearch, isAttendanceTab, type AttendanceTab } from "@/lib/attendance-tabs";
import { sessionHasPermission, useAuth } from "@/lib/auth";
import { firstAllowedTenantPath, planAllowsStudentAttendance } from "@/lib/permissions";
import "@/file-routes";

const AttendanceWorkspace = lazy(() =>
  import("@/components/school/attendance/AttendanceWorkspace").then((m) => ({
    default: m.AttendanceWorkspace,
  })),
);

type AttendanceSearch = {
  tab?: AttendanceTab;
};

export const Route = createFileRoute("/tenant/attendance")({
  validateSearch: (search: Record<string, unknown>): AttendanceSearch => ({
    tab: isAttendanceTab(search.tab) ? search.tab : undefined,
  }),
  component: AttendanceRoute,
  pendingComponent: () => <WorkspacePending label="Opening attendance…" />,
});

function AttendanceRoute() {
  const { session, hydrated } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!hydrated || !session) return;
    const allowed =
      sessionHasPermission(session, "attendance") || sessionHasPermission(session, "students");
    if (!allowed) {
      toast.error("You do not have access to this section");
      navigate({ to: firstAllowedTenantPath(session.permissions), replace: true });
      return;
    }
    if (!planAllowsStudentAttendance(session.planFlags)) {
      toast.error("Student attendance is not on your plan");
      navigate({ to: firstAllowedTenantPath(session.permissions), replace: true });
    }
  }, [hydrated, session, navigate]);

  if (!planAllowsStudentAttendance(session?.planFlags)) return null;
  return (
    <Suspense fallback={<WorkspacePending label="Opening attendance…" />}>
      <AttendanceWorkspace />
    </Suspense>
  );
}

export { attendanceTabFromSearch };
