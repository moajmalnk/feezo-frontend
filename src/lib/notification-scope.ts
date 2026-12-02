import {
  isStaffSelfPortalSession,
  sessionCanAccessSettings,
  sessionHasAnyFinance,
  sessionHasPermission,
  type Session,
} from "@/lib/auth";
import type { TenantNotification } from "@/lib/tenant-store";

function hrefPath(href?: string): string {
  if (!href?.trim()) return "";
  try {
    return new URL(href, "https://feezo.local").pathname.toLowerCase();
  } catch {
    return href.split("?")[0]?.toLowerCase() ?? "";
  }
}

function hrefHasStaffId(href: string | undefined, staffId: string): boolean {
  if (!href || !staffId) return false;
  try {
    const url = new URL(href, "https://feezo.local");
    return url.searchParams.get("id") === staffId;
  } catch {
    return href.includes(`id=${encodeURIComponent(staffId)}`) || href.includes(`id=${staffId}`);
  }
}

function looksLikePayrollOrFinanceStaff(n: TenantNotification): boolean {
  const hay = `${n.title} ${n.body} ${n.href ?? ""}`.toLowerCase();
  return (
    hay.includes("payroll") ||
    hay.includes("salary") ||
    hay.includes("finance") ||
    hay.includes("/tenant/finance")
  );
}

/**
 * Scope campus notifications to what this login can act on.
 * Teachers / staff-self portal: class admissions, own profile, attendance — not fees/payroll/transport.
 */
export function filterNotificationsForSession(
  notifications: TenantNotification[],
  session: Session | null | undefined,
): TenantNotification[] {
  if (!session) return [];
  const staffPortal = isStaffSelfPortalSession(session);
  const canFinance = sessionHasAnyFinance(session);
  const canStudents = sessionHasPermission(session, "students");
  const canStaff = sessionHasPermission(session, "staff");
  const canSettings = sessionCanAccessSettings(session);
  const selfStaffId = session.staffId?.trim() || "";

  return notifications.filter((n) => {
    const path = hrefPath(n.href);

    switch (n.category) {
      case "fees":
        return canFinance && !staffPortal;
      case "transport":
        return !staffPortal && (canSettings || canFinance);
      case "admissions":
        return canStudents;
      case "staff": {
        if (!canStaff) return false;
        if (staffPortal) {
          if (looksLikePayrollOrFinanceStaff(n)) return false;
          // Own profile / attendance about me; hide school-wide roster alerts.
          if (selfStaffId && hrefHasStaffId(n.href, selfStaffId)) return true;
          const hay = `${n.title} ${n.body}`.toLowerCase();
          if (hay.includes("attendance") && !hay.includes("payroll")) return true;
          return false;
        }
        return true;
      }
      case "system": {
        if (path.startsWith("/tenant/finance")) return canFinance && !staffPortal;
        if (path.startsWith("/tenant/settings")) {
          if (staffPortal) return false;
          return canSettings;
        }
        if (staffPortal) {
          // Teacher-safe destinations only.
          return (
            path === "" ||
            path.startsWith("/tenant/dashboard") ||
            path.startsWith("/tenant/attendance") ||
            path.startsWith("/tenant/students") ||
            path.startsWith("/tenant/support") ||
            (path.startsWith("/tenant/staff") && hrefHasStaffId(n.href, selfStaffId))
          );
        }
        return true;
      }
      default:
        return !staffPortal;
    }
  });
}

/** Demo feed when offline / seed mode for class teachers. */
export const SEED_NOTIFICATIONS_TEACHER: TenantNotification[] = [
  {
    id: "NTF-T-001",
    title: "Mark class attendance",
    body: "Open Attendance to mark Present / Absent for your assigned classes.",
    category: "system",
    read: false,
    createdAt: "2026-07-08T04:30:00.000Z",
    timeLabel: "1h ago",
    href: "/tenant/attendance",
  },
  {
    id: "NTF-T-002",
    title: "New student in your campus",
    body: "A new admission was logged. Check Students if they are in your class.",
    category: "admissions",
    read: false,
    createdAt: "2026-07-07T11:15:00.000Z",
    timeLabel: "Yesterday",
    href: "/tenant/students",
  },
  {
    id: "NTF-T-003",
    title: "Teacher home tip",
    body: "Use Teacher home for Mark my students, Record my attendance, and My Profile.",
    category: "system",
    read: true,
    createdAt: "2026-07-01T08:00:00.000Z",
    timeLabel: "1w ago",
    href: "/tenant/dashboard",
  },
];
