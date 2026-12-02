import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { WorkspacePending } from "@/components/workspace/WorkspacePending";
import { homePathForSession, useAuth } from "@/lib/auth";

export const Route = createFileRoute("/tenant/")({
  component: TenantIndexRedirect,
  pendingComponent: () => (
    <WorkspacePending label="Opening workspace…" detail="Taking you to your home…" />
  ),
});

function TenantIndexRedirect() {
  const navigate = useNavigate();
  const { session, hydrated } = useAuth();

  useEffect(() => {
    if (!hydrated) return;
    if (!session) {
      navigate({ to: "/login", replace: true });
      return;
    }
    const dest = homePathForSession(session);
    navigate({ to: dest, replace: true });
  }, [hydrated, session, navigate]);

  return (
    <WorkspacePending label="Opening workspace…" detail="Taking you to your home…" />
  );
}
