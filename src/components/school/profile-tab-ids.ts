/** Tab ids shared by route search parsing and the profile tab UI. No UI imports. */

export const STUDENT_PROFILE_TAB_IDS = [
  "profile",
  "academic",
  "attendance",
  "documents",
  "payments",
  "parents-app",
] as const;

export const STAFF_PROFILE_TAB_IDS = [
  "profile",
  "professional",
  "attendance",
  "documents",
  "payments",
] as const;

export type StudentProfileTabId = (typeof STUDENT_PROFILE_TAB_IDS)[number];
export type StaffProfileTabId = (typeof STAFF_PROFILE_TAB_IDS)[number];
export type ProfileDetailTabId = StudentProfileTabId | StaffProfileTabId;

export function isStudentProfileTab(value: unknown): value is StudentProfileTabId {
  return (
    typeof value === "string" && (STUDENT_PROFILE_TAB_IDS as readonly string[]).includes(value)
  );
}

export function isStaffProfileTab(value: unknown): value is StaffProfileTabId {
  return typeof value === "string" && (STAFF_PROFILE_TAB_IDS as readonly string[]).includes(value);
}
