/** Indian Aadhaar — 12 numeric digits. */

export function normalizeAadhaar(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, 12);
}

export function isValidAadhaar(raw: string): boolean {
  return /^\d{12}$/.test(normalizeAadhaar(raw));
}

/** `null` when empty or valid; otherwise a short message for the UI. */
export function aadhaarValidationMessage(raw: string): string | null {
  const digits = normalizeAadhaar(raw);
  if (!digits) return null;
  if (digits.length === 12) return null;
  return "Aadhaar must be exactly 12 digits";
}

/**
 * Student-field value while editing in documents: keep the last valid number
 * if the user is mid-edit with a partial invalid value.
 */
export function aadhaarForStorage(raw: string, previous?: string): string | undefined {
  const digits = normalizeAadhaar(raw);
  if (!digits) return undefined;
  if (isValidAadhaar(digits)) return digits;
  const prev = previous ? normalizeAadhaar(previous) : "";
  return prev.length === 12 ? prev : undefined;
}