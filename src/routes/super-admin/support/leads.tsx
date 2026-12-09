import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/super-admin/support/leads")({
  beforeLoad: () => {
    throw redirect({ href: "/super-admin/leads" });
  },
  component: () => null,
});
