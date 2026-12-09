import { useCallback } from "react";
import { createFileRoute, Outlet, useNavigate, useParams } from "@tanstack/react-router";

import { LeadsView } from "@/components/admin/LeadsView";

export const Route = createFileRoute("/super-admin/leads")({
  component: LeadsPage,
});

function LeadsPage() {
  const navigate = useNavigate();
  const { leadId } = useParams({ strict: false }) as { leadId?: string };

  const onSelect = useCallback(
    (id: string | null, opts?: { replace?: boolean }) => {
      if (id) {
        void navigate({
          href: `/super-admin/leads/${encodeURIComponent(id)}`,
          replace: opts?.replace,
        });
      } else {
        void navigate({ href: "/super-admin/leads", replace: opts?.replace });
      }
    },
    [navigate],
  );

  return (
    <div className="grid grid-cols-12 gap-4 sm:gap-5">
      <LeadsView selectedId={leadId ? leadId.toUpperCase() : null} onSelect={onSelect} />
      <Outlet />
    </div>
  );
}
