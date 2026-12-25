import {
  isSupportedTerm,
  isValidCustomerType,
  isValidProductPrice,
} from '@/lib/calculations';
import {
  APPROVED_LIMIT_BOUNDS,
  BIRTH_YEAR_LIMITS,
  CONSULTATION_STATUSES,
  PRICE_LIMITS,
  SUPPORTED_TERMS,
  isApprovedStatus,
} from '@/lib/pricingConfig';
import type {
  ConsultationStatus,
  ValidatedConsultationInput,
} from '@/types/consultation';

export const PHONE_REGEX = /^0(3|5|7|8|9)\d{8}$/;
export const GMAIL_REGEX = /^[a-z0-9._%+-]+@gmail\.com$/;

export const NAME_MIN_LENGTH = 2;
export const NAME_MAX_LENGTH = 100;
export const PRODUCT_MIN_LENGTH = 2;
export const PRODUCT_MAX_LENGTH = 200;
export const CLIENT_REQUEST_ID_MIN_LENGTH = 8;
export const CLIENT_REQUEST_ID_MAX_LENGTH = 128;

/**
 * Normalizes a Vietnamese mobile phone number:
 * - Trims whitespace
 * - Removes spaces, dots, and dashes/hyphens
 * - Converts leading "+84" to "0"
 */
export function normalizePhone(raw: string): string {
  const stripped = raw.trim().replace(/[\s.\-\u2010-\u2015()]+/g, '');
  if (stripped.startsWith('+84')) {
    return `0${stripped.slice(3)}`;
  }
  return stripped;
}

export function isValidPhone(rawOrNormalized: string): boolean {
  const normalized = normalizePhone(rawOrNormalized);
  return PHONE_REGEX.test(normalized);
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidGmail(raw: string): boolean {
  const normalized = normalizeEmail(raw);
  return GMAIL_REGEX.test(normalized);
}

export function isValidConsultationStatus(
  value: unknown
): value is ConsultationStatus {
  return (
    typeof value === 'string' &&
    (CONSULTATION_STATUSES as readonly string[]).includes(value)
  );
}

export function isValidBirthYear(
  value: unknown,
  referenceYear = new Date().getFullYear()
): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    Number.isInteger(value) &&
    value >= BIRTH_YEAR_LIMITS.MIN &&
    value <= referenceYear
  );
}

export function calculateAgeFromBirthYear(
  birthYear: number,
  referenceYear = new Date().getFullYear()
): number {
  return Math.max(0, referenceYear - birthYear);
}

export function isValidApprovedLimit(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    Number.isInteger(value) &&
    value >= APPROVED_LIMIT_BOUNDS.MIN &&
    value <= APPROVED_LIMIT_BOUNDS.MAX
  );
}

/**
 * Escapes special RegExp characters before passing user search strings into MongoDB $regex.
 */
export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export type ConsultationValidationResult =
  | {
      valid: true;
      data: ValidatedConsultationInput;
      fieldErrors: Record<string, never>;
    }
  | {
      valid: false;
      data?: undefined;
      fieldErrors: Record<string, string>;
    };

/**
 * Shared validation for consultation payloads used by API routes and frontend helpers.
 */
export function validateConsultationInput(
  raw: unknown
): ConsultationValidationResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      valid: false,
      fieldErrors: { _form: 'Dữ liệu gửi lên không hợp lệ.' },
    };
  }

  const input = raw as Record<string, unknown>;
  const fieldErrors: Record<string, string> = {};

  // customerName
  const customerName =
    typeof input.customerName === 'string' ? input.customerName.trim() : '';
  if (customerName.length < NAME_MIN_LENGTH || customerName.length > NAME_MAX_LENGTH) {
    fieldErrors.customerName = `Tên khách hàng phải từ ${NAME_MIN_LENGTH} đến ${NAME_MAX_LENGTH} ký tự.`;
  }

  // customerPhone
  const rawPhone =
    typeof input.customerPhone === 'string' ? input.customerPhone : '';
  const customerPhone = normalizePhone(rawPhone);
  if (!customerPhone) {
    fieldErrors.customerPhone = 'Vui lòng nhập số điện thoại khách hàng.';
  } else if (!PHONE_REGEX.test(customerPhone)) {
    fieldErrors.customerPhone =
      'Số điện thoại không hợp lệ (cần 10 số, đầu 03/05/07/08/09 hoặc +84).';
  }

  // customerType
  const customerTypeValid = isValidCustomerType(input.customerType);
  if (!customerTypeValid) {
    fieldErrors.customerType = 'Loại khách hàng không hợp lệ (STUDENT hoặc REGULAR).';
  }

  // customerEmail (optional for STUDENT; ignored for REGULAR)
  let customerEmail: string | undefined;
  if (customerTypeValid && input.customerType === 'STUDENT') {
    const rawEmail =
      typeof input.customerEmail === 'string' ? input.customerEmail : '';
    const normalizedEmail = normalizeEmail(rawEmail);
    if (normalizedEmail) {
      if (!GMAIL_REGEX.test(normalizedEmail)) {
        fieldErrors.customerEmail =
          'Email HSSV chỉ chấp nhận địa chỉ @gmail.com hợp lệ (ví dụ: ten@gmail.com).';
      } else {
        customerEmail = normalizedEmail;
      }
    }
  } else {
    // REGULAR: explicitly ignore any client-supplied email
    customerEmail = undefined;
  }

  // birthYear (optional; if provided must be integer between 1900 and current year)
  let birthYear: number | undefined;
  const currentYear = new Date().getFullYear();
  if (
    input.birthYear !== undefined &&
    input.birthYear !== null &&
    input.birthYear !== ''
  ) {
    if (!isValidBirthYear(input.birthYear, currentYear)) {
      fieldErrors.birthYear = `Năm sinh không hợp lệ (nhập 4 chữ số từ ${BIRTH_YEAR_LIMITS.MIN} đến ${currentYear}).`;
    } else {
      birthYear = input.birthYear;
    }
  }

  // status (optional on create, defaults to APPROVED)
  let status: ConsultationStatus = 'APPROVED';
  if (input.status !== undefined && input.status !== null && input.status !== '') {
    if (!isValidConsultationStatus(input.status)) {
      fieldErrors.status =
        'Trạng thái duyệt không hợp lệ (chỉ nhận APPROVED, APPROVED_UNUSED hoặc REJECTED).';
    } else {
      status = input.status;
    }
  }

  // approvedLimit (optional; stored when status is APPROVED or APPROVED_UNUSED)
  let approvedLimit: number | undefined;
  if (
    isApprovedStatus(status) &&
    input.approvedLimit !== undefined &&
    input.approvedLimit !== null &&
    input.approvedLimit !== ''
  ) {
    if (!isValidApprovedLimit(input.approvedLimit)) {
      fieldErrors.approvedLimit = `Hạn mức duyệt phải là số nguyên từ 1 đến ${APPROVED_LIMIT_BOUNDS.MAX.toLocaleString('vi-VN')} đ.`;
    } else {
      approvedLimit = input.approvedLimit;
    }
  }

  // productName
  const productName =
    typeof input.productName === 'string' ? input.productName.trim() : '';
  if (
    productName.length < PRODUCT_MIN_LENGTH ||
    productName.length > PRODUCT_MAX_LENGTH
  ) {
    fieldErrors.productName = `Tên sản phẩm phải từ ${PRODUCT_MIN_LENGTH} đến ${PRODUCT_MAX_LENGTH} ký tự.`;
  }

  // price
  const price = input.price;
  if (typeof price !== 'number' || !Number.isFinite(price)) {
    fieldErrors.price = 'Giá sản phẩm phải là số hợp lệ.';
  } else if (!Number.isInteger(price)) {
    fieldErrors.price = 'Giá sản phẩm phải là số nguyên VNĐ.';
  } else if (price < PRICE_LIMITS.MIN) {
    fieldErrors.price = 'Giá sản phẩm phải lớn hơn 0 đ.';
  } else if (price > PRICE_LIMITS.MAX) {
    fieldErrors.price = `Giá sản phẩm không được vượt quá ${PRICE_LIMITS.MAX.toLocaleString('vi-VN')} đ.`;
  }

  // hasInsurance
  if (typeof input.hasInsurance !== 'boolean') {
    fieldErrors.hasInsurance = 'Trạng thái bảo hiểm phải là đúng hoặc sai.';
  }

  // selectedTerm
  if (!isSupportedTerm(input.selectedTerm)) {
    fieldErrors.selectedTerm = `Kỳ hạn chỉ chấp nhận: ${SUPPORTED_TERMS.join(', ')} tháng.`;
  }

  // consentGiven
  if (input.consentGiven !== true) {
    fieldErrors.consentGiven =
      'Cần xác nhận khách hàng đồng ý lưu thông tin liên hệ trước khi lưu.';
  }

  // clientRequestId
  const clientRequestId =
    typeof input.clientRequestId === 'string' ? input.clientRequestId.trim() : '';
  if (
    clientRequestId.length < CLIENT_REQUEST_ID_MIN_LENGTH ||
    clientRequestId.length > CLIENT_REQUEST_ID_MAX_LENGTH
  ) {
    fieldErrors.clientRequestId = 'Mã yêu cầu chống trùng (clientRequestId) không hợp lệ.';
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { valid: false, fieldErrors };
  }

  if (
    !isValidCustomerType(input.customerType) ||
    !isValidProductPrice(price) ||
    !isSupportedTerm(input.selectedTerm) ||
    typeof input.hasInsurance !== 'boolean'
  ) {
    return { valid: false, fieldErrors };
  }

  return {
    valid: true,
    fieldErrors: {},
    data: {
      customerName,
      customerPhone,
      ...(customerEmail ? { customerEmail } : {}),
      ...(birthYear !== undefined ? { birthYear } : {}),
      productName,
      price,
      customerType: input.customerType,
      hasInsurance: input.hasInsurance,
      selectedTerm: input.selectedTerm,
      status,
      ...(approvedLimit !== undefined ? { approvedLimit } : {}),
      consentGiven: true,
      clientRequestId,
    },
  };
}
