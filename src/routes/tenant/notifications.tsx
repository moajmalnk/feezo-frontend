import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

import { WorkspacePending } from "@/components/workspace/WorkspacePending";

const NotificationsPage = lazy(() =>
  import("@/components/school/NotificationsPage").then((m) => ({
    default: m.NotificationsPage,
  })),
);

export const Route = createFileRoute("/tenant/notifications")({
  component: NotificationsRoute,
  pendingComponent: () => <WorkspacePending label="Opening notifications…" />,
});

function NotificationsRoute() {
  return (
    <Suspense fallback={<WorkspacePending label="Opening notifications…" />}>
      <NotificationsPage />
    </Suspense>
  );
}
