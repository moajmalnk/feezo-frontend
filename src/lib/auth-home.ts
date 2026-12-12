import type { Session } from "@/lib/auth";
import { firstAllowedTenantPath } from "@/lib/permissions";

const ROLE_HOME: Record<"super_admin" | "school_admin", string> = {
  super_admin: "/super-admin/overview",
  school_admin: "/tenant/dashboard",
};

export function homePathForSession(session: Session): string {
  if (session.role === "tenant_user") {
    return firstAllowedTenantPath(session.permissions, session.staffId);
  }
  return ROLE_HOME[session.role];
}

export function isTenantWorkspaceSession(
  session: Session | null | undefined,
): session is Session & { role: "school_admin" | "tenant_user" } {
  return session?.role === "school_admin" || session?.role === "tenant_user";
}
