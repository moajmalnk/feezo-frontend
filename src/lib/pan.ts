/** Indian PAN — 10 characters: 5 letters + 4 digits + 1 letter (e.g. ABCDE1234F). */

const PAN_PATTERN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

export function normalizePan(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 10);
}

export function isValidPan(raw: string): boolean {
  return PAN_PATTERN.test(normalizePan(raw));
}

/** `null` when empty or valid; otherwise a short message for the UI. */
export function panValidationMessage(raw: string): string | null {
  const pan = normalizePan(raw);
  if (!pan) return null;
  if (isValidPan(pan)) return null;
  if (pan.length < 10) {
    return "PAN must be 10 characters (e.g. ABCDE1234F)";
  }
  return "Enter a valid PAN: 5 letters, 4 digits, then 1 letter";
}