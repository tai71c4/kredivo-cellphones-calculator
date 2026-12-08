import type { CustomerType, InstallmentTerm } from '@/types/consultation';

/**
 * Single source of truth for all Kredivo x CellphoneS pricing rates,
 * installment terms, limits, labels, and retention policies.
 */
export const SUPPORTED_TERMS: readonly InstallmentTerm[] = [3, 6, 9, 12] as const;

export const CUSTOMER_TYPES: readonly CustomerType[] = ['STUDENT', 'REGULAR'] as const;

export const CUSTOMER_TYPE_LABELS: Readonly<Record<CustomerType, string>> = {
  STUDENT: 'HSSV',
  REGULAR: 'Khách thường',
};

export const PRICE_LIMITS = {
  MIN: 1,
  MAX: 200_000_000,
} as const;

/**
 * Insurance rate: 0.59% calculated once on the total product price,
 * then divided evenly across the installment term.
 * NOTE: Business confirmation required with Kredivo operations.
 */
export const INSURANCE_RATE = 0.0059;
export const INSURANCE_RATE_DISPLAY = '0.59%';

/**
 * Monthly system fee in VND by customer type and installment term.
 */
export const SYSTEM_FEE_PER_MONTH: Readonly<
  Record<CustomerType, Readonly<Record<InstallmentTerm, number>>>
> = {
  STUDENT: {
    3: 0,
    6: 0,
    9: 0,
    12: 0,
  },
  REGULAR: {
    3: 0,
    6: 0,
    9: 22_000,
    12: 33_000,
  },
};

export const DEFAULT_DATA_RETENTION_DAYS = 365;

export function getDataRetentionDays(): number {
  const raw = process.env.DATA_RETENTION_DAYS;
  if (!raw) return DEFAULT_DATA_RETENTION_DAYS;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return DEFAULT_DATA_RETENTION_DAYS;
  }
  return parsed;
}

export function getDataRetentionSeconds(): number {
  return getDataRetentionDays() * 24 * 60 * 60;
}
