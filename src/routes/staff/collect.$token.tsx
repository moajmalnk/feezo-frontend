import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useEffect } from "react";

import { WorkspacePending } from "@/components/workspace/WorkspacePending";
import { applyNoindex } from "@/lib/seo/public-pages";

const StaffCollectPage = lazy(() =>
  import("./StaffCollectPage").then((m) => ({ default: m.StaffCollectPage })),
);

export const Route = createFileRoute("/staff/collect/$token")({
  component: StaffCollectRoute,
});

function StaffCollectRoute() {
  useEffect(() => {
    applyNoindex();
  }, []);
  return (
    <Suspense fallback={<WorkspacePending label="Opening form…" />}>
      <StaffCollectPage />
    </Suspense>
  );
}
