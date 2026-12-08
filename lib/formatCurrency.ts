const viCurrencyFormatter = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 0,
});

const viDateTimeFormatter = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

/**
 * Formats an integer VND amount using vi-VN locale, e.g. "3.450.000 đ".
 */
export function formatVND(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${viCurrencyFormatter.format(safeAmount)} đ`;
}

/**
 * Formats a positive integer with vi-VN thousand separators without currency suffix.
 */
export function formatNumberWithDots(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '';
  return viCurrencyFormatter.format(Math.trunc(value));
}

/**
 * Strips non-digit characters and parses into a non-negative integer or null if empty.
 */
export function parseDigitsToInt(raw: string): number | null {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  const parsed = Number.parseInt(digits, 10);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

/**
 * Formats an ISO date string or Date into vi-VN local date/time.
 */
export function formatDateTimeVN(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return viDateTimeFormatter.format(date);
}

/**
 * Masks a normalized 10-digit Vietnamese phone number, e.g. "0912345789" -> "0912 *** 789".
 */
export function maskPhoneNumber(phone: string): string {
  const cleaned = phone.trim();
  if (cleaned.length < 7) {
    return '***';
  }
  const prefix = cleaned.slice(0, 4);
  const suffix = cleaned.slice(-3);
  return `${prefix} *** ${suffix}`;
}
