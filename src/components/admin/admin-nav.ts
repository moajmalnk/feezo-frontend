import {
  BookOpen,
  CreditCard,
  LayoutDashboard,
  LifeBuoy,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";

export type ViewKey = "overview" | "tenants" | "plans" | "blogs" | "leads" | "support";

export type AdminNavEntry = {
  key: ViewKey;
  label: string;
  shortLabel: string;
  to: string;
  icon: LucideIcon;
};

export const ADMIN_NAV: AdminNavEntry[] = [
  {
    key: "overview",
    label: "Overview",
    shortLabel: "Overview",
    to: "/super-admin/overview",
    icon: LayoutDashboard,
  },
  {
    key: "tenants",
    label: "Tenants",
    shortLabel: "Tenants",
    to: "/super-admin/tenants",
    icon: Users,
  },
  {
    key: "plans",
    label: "Plans",
    shortLabel: "Plans",
    to: "/super-admin/plans",
    icon: CreditCard,
  },
  {
    key: "blogs",
    label: "Blogs",
    shortLabel: "Blogs",
    to: "/super-admin/blogs",
    icon: BookOpen,
  },
  {
    key: "leads",
    label: "Leads",
    shortLabel: "Leads",
    to: "/super-admin/leads",
    icon: UserPlus,
  },
  {
    key: "support",
    label: "Support",
    shortLabel: "Support",
    to: "/super-admin/support",
    icon: LifeBuoy,
  },
];
