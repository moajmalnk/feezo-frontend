import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useEffect } from "react";

import { WorkspacePending } from "@/components/workspace/WorkspacePending";
import { applyNoindex } from "@/lib/seo/public-pages";

const ParentStudentPage = lazy(() =>
  import("./ParentStudentPage").then((m) => ({ default: m.ParentStudentPage })),
);

export const Route = createFileRoute("/parent/student/$token")({
  component: ParentStudentRoute,
});

function ParentStudentRoute() {
  useEffect(() => {
    applyNoindex();
  }, []);
  return (
    <Suspense fallback={<WorkspacePending label="Opening form…" />}>
      <ParentStudentPage />
    </Suspense>
  );
}
