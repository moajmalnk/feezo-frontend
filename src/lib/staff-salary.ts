import { type CurrencyCode, normalizeCurrency } from "@/lib/locale/currencies";
import { formatMoney, getDefaultCurrency } from "@/lib/money";

export type StaffSalaryLimits = {
  /** Monthly amount that is high enough to ask for confirmation. */
  warnAbove: number;
  /** Hard monthly ceiling for one salary component. */
  max: number;
};

/**
 * School payroll ceilings by org currency.
 * Generous enough for senior staff, tight enough to catch extra-digit typos.
 */
const STAFF_SALARY_LIMITS: Record<CurrencyCode, StaffSalaryLimits> = {
  INR: { warnAbove: 200_000, max: 5_000_000 },
  USD: { warnAbove: 20_000, max: 100_000 },
  EUR: { warnAbove: 20_000, max: 100_000 },
  GBP: { warnAbove: 18_000, max: 90_000 },
  AUD: { warnAbove: 25_000, max: 120_000 },
  CAD: { warnAbove: 25_000, max: 120_000 },
  CHF: { warnAbove: 20_000, max: 100_000 },
  AED: { warnAbove: 75_000, max: 400_000 },
  SAR: { warnAbove: 75_000, max: 400_000 },
  OMR: { warnAbove: 8_000, max: 40_000 },
};

export function staffSalaryLimits(currency?: string): StaffSalaryLimits {
  const code = normalizeCurrency(currency ?? getDefaultCurrency());
  return STAFF_SALARY_LIMITS[code] ?? STAFF_SALARY_LIMITS.INR;
}

export function parseSalaryInput(raw: string): number {
  const n = Number(String(raw).replace(/[^0-9.]/g, ""));
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.round(n));
}

export function isStaffSalaryWithinMax(amount: number, currency?: string): boolean {
  const rounded = Math.max(0, Math.round(Number(amount) || 0));
  return rounded <= staffSalaryLimits(currency).max;
}

/** Stored amount used in payroll. Out-of-range values are excluded until corrected. */
export function payrollSafeSalaryAmount(amount: number, currency?: string): number {
  const rounded = Math.max(0, Math.round(Number(amount) || 0));
  return isStaffSalaryWithinMax(rounded, currency) ? rounded : 0;
}

export function staffPayrollSalaryParts(
  staff: { basicSalary?: number; additionalAllowances?: number },
  currency?: string,
): {
  storedBasic: number;
  storedAllowances: number;
  basic: number;
  allowances: number;
  overflow: boolean;
} {
  const storedBasic = Math.max(0, Math.round(Number(staff.basicSalary) || 0));
  const storedAllowances = Math.max(0, Math.round(Number(staff.additionalAllowances) || 0));
  return {
    storedBasic,
    storedAllowances,
    basic: payrollSafeSalaryAmount(storedBasic, currency),
    allowances: payrollSafeSalaryAmount(storedAllowances, currency),
    overflow:
      !isStaffSalaryWithinMax(storedBasic, currency) ||
      !isStaffSalaryWithinMax(storedAllowances, currency),
  };
}

export type StaffSalaryValidation =
  | { ok: true; amount: number; unusuallyHigh: boolean }
  | { ok: false; amount: number; message: string };

export function validateStaffSalaryAmount(
  amount: number,
  opts?: { currency?: string; fieldLabel?: string },
): StaffSalaryValidation {
  const rounded = Math.max(0, Math.round(Number(amount) || 0));
  const limits = staffSalaryLimits(opts?.currency);
  const label = opts?.fieldLabel?.trim() || "Salary";
  if (rounded > limits.max) {
    return {
      ok: false,
      amount: rounded,
      message: `${label} cannot exceed ${formatMoney(limits.max, opts?.currency)}. Check for extra digits.`,
    };
  }
  return {
    ok: true,
    amount: rounded,
    unusuallyHigh: rounded > limits.warnAbove,
  };
}

export function staffSalaryOverflowMessage(
  staff: { basicSalary?: number; additionalAllowances?: number },
  currency?: string,
): string | null {
  const limits = staffSalaryLimits(currency);
  const basic = Math.max(0, Math.round(Number(staff.basicSalary) || 0));
  const allowances = Math.max(0, Math.round(Number(staff.additionalAllowances) || 0));
  if (basic <= limits.max && allowances <= limits.max) return null;
  return `Saved salary exceeds the ${formatMoney(limits.max, currency)} monthly maximum. Enter a realistic amount so payroll totals stay accurate.`;
}
