import { describe, expect, it } from 'vitest';
import { maskPhoneNumber } from '@/lib/formatCurrency';
import {
  calculateAgeFromBirthYear,
  escapeRegex,
  isValidBirthYear,
  isValidConsultationStatus,
  isValidGmail,
  isValidPhone,
  normalizePhone,
  validateConsultationInput,
} from '@/lib/validations';

const BASE_VALID_REGULAR = {
  customerName: 'Nguyễn Văn An',
  customerPhone: '0912345678',
  productName: 'iPhone 16 Pro Max 256GB',
  price: 32_990_000,
  customerType: 'REGULAR' as const,
  hasInsurance: true,
  selectedTerm: 12 as const,
  consentGiven: true,
  clientRequestId: '11111111-2222-4333-8444-555555555555',
};

describe('phone normalization and validation', () => {
  it.each([
    ['0321234567', '0321234567'],
    ['0561234567', '0561234567'],
    ['0701234567', '0701234567'],
    ['0811234567', '0811234567'],
    ['0981234567', '0981234567'],
    ['+84912345678', '0912345678'],
    ['+84 912.345-678', '0912345678'],
    ['0912 345 678', '0912345678'],
  ])('normalizes and validates valid phone %s -> %s', (raw, expected) => {
    expect(normalizePhone(raw)).toBe(expected);
    expect(isValidPhone(raw)).toBe(true);
  });

  it.each([
    '091234567', // too short (9 digits)
    '09123456789', // too long (11 digits)
    '0123456789', // invalid prefix 01
    '0241234567', // invalid prefix 02
    '0412345678', // invalid prefix 04
    '0612345678', // invalid prefix 06
    '84912345678', // missing '+'
    '09123abc78', // contains letters
    '',
  ])('rejects invalid phone %s', (raw) => {
    expect(isValidPhone(raw)).toBe(false);
  });

  it('masks phone number cleanly for display', () => {
    expect(maskPhoneNumber('0912345789')).toBe('0912 *** 789');
  });
});

describe('Gmail validation (STUDENT only)', () => {
  it('accepts valid @gmail.com including uppercase and normalizes to lowercase', () => {
    expect(isValidGmail('SinhVien.2026@GMAIL.COM')).toBe(true);

    const res = validateConsultationInput({
      ...BASE_VALID_REGULAR,
      customerType: 'STUDENT',
      customerEmail: '  Nguyen.An+CPS@GMAIL.COM  ',
    });

    expect(res.valid).toBe(true);
    if (res.valid) {
      expect(res.data.customerEmail).toBe('nguyen.an+cps@gmail.com');
    }
  });

  it('allows empty or missing email when customerType is STUDENT', () => {
    const res = validateConsultationInput({
      ...BASE_VALID_REGULAR,
      customerType: 'STUDENT',
      customerEmail: '',
    });

    expect(res.valid).toBe(true);
    if (res.valid) {
      expect(res.data.customerEmail).toBeUndefined();
      expect('customerEmail' in res.data).toBe(false);
    }
  });

  it.each([
    'user@yahoo.com',
    'sv@school.edu.vn',
    'name@gmail.com.vn',
    'not-an-email',
    '@gmail.com',
  ])('rejects non-gmail or invalid email %s for STUDENT', (badEmail) => {
    const res = validateConsultationInput({
      ...BASE_VALID_REGULAR,
      customerType: 'STUDENT',
      customerEmail: badEmail,
    });

    expect(res.valid).toBe(false);
    expect(res.fieldErrors.customerEmail).toContain('@gmail.com');
  });

  it('ignores and drops customerEmail when customerType is REGULAR', () => {
    const res = validateConsultationInput({
      ...BASE_VALID_REGULAR,
      customerType: 'REGULAR',
      customerEmail: 'should.not.be.saved@gmail.com',
    });

    expect(res.valid).toBe(true);
    if (res.valid) {
      expect(res.data.customerEmail).toBeUndefined();
      expect('customerEmail' in res.data).toBe(false);
    }
  });
});

describe('consent and regex escaping', () => {
  it('rejects consentGiven = false', () => {
    const res = validateConsultationInput({
      ...BASE_VALID_REGULAR,
      consentGiven: false,
    });

    expect(res.valid).toBe(false);
    expect(res.fieldErrors.consentGiven).toBeTruthy();
  });

  it('escapes RegExp special characters safely', () => {
    expect(escapeRegex('iPhone (16) + [Pro].*?^$')).toBe(
      'iPhone \\(16\\) \\+ \\[Pro\\]\\.\\*\\?\\^\\$'
    );
  });
});

describe('birthYear, age calculation, and consultation status', () => {
  it('calculates age accurately from birthYear', () => {
    expect(calculateAgeFromBirthYear(2002, 2026)).toBe(24);
    expect(calculateAgeFromBirthYear(2000, 2026)).toBe(26);
    expect(isValidBirthYear(2002, 2026)).toBe(true);
    expect(isValidBirthYear(1899, 2026)).toBe(false);
    expect(isValidBirthYear(2027, 2026)).toBe(false);
    expect(isValidBirthYear(2002.5, 2026)).toBe(false);
  });

  it('defaults status to APPROVED and accepts optional birthYear + approvedLimit', () => {
    const defaultRes = validateConsultationInput(BASE_VALID_REGULAR);
    expect(defaultRes.valid).toBe(true);
    if (defaultRes.valid) {
      expect(defaultRes.data.status).toBe('APPROVED');
      expect(defaultRes.data.birthYear).toBeUndefined();
      expect(defaultRes.data.approvedLimit).toBeUndefined();
    }

    const withBirthAndLimit = validateConsultationInput({
      ...BASE_VALID_REGULAR,
      birthYear: 2001,
      status: 'APPROVED',
      approvedLimit: 15_000_000,
    });
    expect(withBirthAndLimit.valid).toBe(true);
    if (withBirthAndLimit.valid) {
      expect(withBirthAndLimit.data.birthYear).toBe(2001);
      expect(withBirthAndLimit.data.status).toBe('APPROVED');
      expect(withBirthAndLimit.data.approvedLimit).toBe(15_000_000);
    }

    const withUnusedAndLimit = validateConsultationInput({
      ...BASE_VALID_REGULAR,
      status: 'APPROVED_UNUSED',
      approvedLimit: 8_000_000,
    });
    expect(withUnusedAndLimit.valid).toBe(true);
    if (withUnusedAndLimit.valid) {
      expect(withUnusedAndLimit.data.status).toBe('APPROVED_UNUSED');
      expect(withUnusedAndLimit.data.approvedLimit).toBe(8_000_000);
    }

    // REJECTED drops any approvedLimit
    const rejectedRes = validateConsultationInput({
      ...BASE_VALID_REGULAR,
      status: 'REJECTED',
      approvedLimit: 15_000_000,
    });
    expect(rejectedRes.valid).toBe(true);
    if (rejectedRes.valid) {
      expect(rejectedRes.data.status).toBe('REJECTED');
      expect(rejectedRes.data.approvedLimit).toBeUndefined();
    }
  });

  it('rejects PENDING/invalid status, invalid birthYear, and invalid approvedLimit', () => {
    expect(isValidConsultationStatus('APPROVED')).toBe(true);
    expect(isValidConsultationStatus('APPROVED_UNUSED')).toBe(true);
    expect(isValidConsultationStatus('REJECTED')).toBe(true);
    expect(isValidConsultationStatus('PENDING')).toBe(false);
    expect(isValidConsultationStatus('UNKNOWN')).toBe(false);

    const badRes = validateConsultationInput({
      ...BASE_VALID_REGULAR,
      birthYear: 1850,
      status: 'PENDING',
    });
    expect(badRes.valid).toBe(false);
    expect(badRes.fieldErrors.birthYear).toBeTruthy();
    expect(badRes.fieldErrors.status).toBeTruthy();

    const badLimit = validateConsultationInput({
      ...BASE_VALID_REGULAR,
      status: 'APPROVED',
      approvedLimit: -100,
    });
    expect(badLimit.valid).toBe(false);
    expect(badLimit.fieldErrors.approvedLimit).toBeTruthy();
  });
});
