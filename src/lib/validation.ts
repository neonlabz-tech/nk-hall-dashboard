/**
 * Shared validation and input-sanitization helpers for NK Wedding Hall Dashboard.
 * Enforces Sri Lankan phone formats (0XXXXXXXXX or +94XXXXXXXXX), numeric LKR inputs,
 * email format, and physical address length across frontend forms and API routes.
 */

export function normalizePhone(phone: string): string {
  return phone.replace(/[^\d]/g, "");
}

/**
 * Strips any letters or disallowed characters while typing into phone fields.
 * Allows only digits, spaces, and a leading '+'.
 */
export function sanitizePhoneInput(value: string): string {
  const hasLeadingPlus = value.trimStart().startsWith("+");
  const cleaned = value.replace(/[^\d\s]/g, "");
  return (hasLeadingPlus ? "+" : "") + cleaned.slice(0, 15);
}

/**
 * Strips all non-digit characters while typing into LKR price, amount, or count fields.
 */
export function sanitizeNumericInput(value: string): string {
  return value.replace(/[^\d]/g, "");
}

/**
 * Validates Sri Lankan phone numbers:
 * - Local 10-digit format starting with 0 (e.g. 077 451 2290, 021 222 4410)
 * - International format starting with +94 or 94 followed by 9 digits (e.g. +94 77 451 2290)
 */
export function isValidPhone(phone: string): boolean {
  const trimmed = phone.trim();
  if (!trimmed) return false;
  if (!/^\+?[\d\s]+$/.test(trimmed)) return false;
  const digits = normalizePhone(trimmed);
  if (digits.startsWith("0") && digits.length === 10) return true;
  if (digits.startsWith("94") && digits.length === 11) return true;
  return false;
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function isValidAddress(address: string): boolean {
  return address.trim().length >= 5;
}
