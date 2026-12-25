import type { Department, Role, Staff } from "@/lib/tenant-store";

export function normalizeDepartmentNameKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function normalizeStaffRoleKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/** Unique department labels for staff filters (config + roster), case-insensitive. */
export function staffDepartmentFilterOptions(
  departments: Department[],
  staff: Pick<Staff, "dept">[],
): string[] {
  const byKey = new Map<string, string>();
  for (const dept of departments) {
    const label = dept.name.trim();
    if (!label) continue;
    const key = normalizeDepartmentNameKey(label);
    if (!byKey.has(key)) byKey.set(key, label);
  }
  for (const member of staff) {
    const label = member.dept.trim();
    if (!label) continue;
    const key = normalizeDepartmentNameKey(label);
    if (!byKey.has(key)) byKey.set(key, label);
  }
  return Array.from(byKey.values()).sort((a, b) => a.localeCompare(b, "en"));
}

export function staffDeptMatchesFilter(memberDept: string, filterValue: string): boolean {
  if (filterValue === "all") return true;
  return normalizeDepartmentNameKey(memberDept) === normalizeDepartmentNameKey(filterValue);
}

/** Unique role labels for staff filters (config + roster), case-insensitive. */
export function staffRoleFilterOptions(
  roles: Pick<Role, "title">[],
  staff: Pick<Staff, "role">[],
): string[] {
  const byKey = new Map<string, string>();
  for (const role of roles) {
    const label = role.title.trim();
    if (!label) continue;
    const key = normalizeStaffRoleKey(label);
    if (!byKey.has(key)) byKey.set(key, label);
  }
  for (const member of staff) {
    const label = member.role.trim();
    if (!label) continue;
    const key = normalizeStaffRoleKey(label);
    if (!byKey.has(key)) byKey.set(key, label);
  }
  return Array.from(byKey.values()).sort((a, b) => a.localeCompare(b, "en"));
}

export function staffRoleMatchesFilter(memberRole: string, filterValue: string): boolean {
  if (filterValue === "all") return true;
  return normalizeStaffRoleKey(memberRole) === normalizeStaffRoleKey(filterValue);
}