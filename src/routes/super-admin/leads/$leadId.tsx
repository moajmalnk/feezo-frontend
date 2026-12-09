import { createFileRoute } from "@tanstack/react-router";

/** Deep link to a single lead; the parent `LeadsView` reads `leadId` and opens it. */
export const Route = createFileRoute("/super-admin/leads/$leadId")({
  component: () => null,
});
