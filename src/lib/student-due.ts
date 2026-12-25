/**
 * Stored `student.due` / year-ledger due live in signed 32-bit INT columns.
 * Overflow, clamp, or a mis-mapped non-fee value (phone, id, …) lands on
 * 2_147_483_647 (₹2,14,74,83,647) — never a real school-fee balance.
 */
export const MYSQL_SIGNED_INT_MAX = 2_147_483_647;

/** Parse a stored due into a usable rupee amount, dropping corrupt INT-max sentinels. */
export function sanitizeStoredStudentDue(value: unknown): number {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(n)) return 0;
  const rounded = Math.round(n);
  if (rounded <= 0) return 0;
  if (rounded >= MYSQL_SIGNED_INT_MAX) return 0;
  return rounded;
}
