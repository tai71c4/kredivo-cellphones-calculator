import type {
  ConsultationStatus,
  CustomerType,
  InstallmentTerm,
} from '@/types/consultation';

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

export const CONSULTATION_STATUSES: readonly ConsultationStatus[] = [
  'APPROVED',
  'APPROVED_UNUSED',
  'REJECTED',
] as const;

export const CONSULTATION_STATUS_LABELS: Readonly<
  Record<ConsultationStatus, string>
> = {
  APPROVED: 'Đã duyệt',
  APPROVED_UNUSED: 'Duyệt · Chưa dùng',
  REJECTED: 'Từ chối',
};

export function isApprovedStatus(status: ConsultationStatus): boolean {
  return status === 'APPROVED' || status === 'APPROVED_UNUSED';
}

export const APPROVED_LIMIT_BOUNDS = {
  MIN: 1,
  MAX: 500_000_000,
} as const;

export const BIRTH_YEAR_LIMITS = {
  MIN: 1900,
} as const;

export const PRICE_LIMITS = {
  MIN: 1,
  MAX: 200_000_000,
} as const;

/**
 * Monthly insurance rate: 0.59% per month calculated on the loan amount (product price).
 * Total insurance over T months = price * INSURANCE_RATE * T.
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
