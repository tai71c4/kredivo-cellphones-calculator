import { describe, expect, it } from 'vitest';
import { calculateAllTerms, calculateInstallment } from '@/lib/calculations';
import { INSURANCE_RATE, PRICE_LIMITS } from '@/lib/pricingConfig';
import type { InstallmentTerm } from '@/types/consultation';

describe('calculateInstallment', () => {
  describe('STUDENT (HSSV) - all terms 3, 6, 9, 12', () => {
    const price = 12_000_000;
    const expectedInsuranceTotal = Math.round(price * INSURANCE_RATE); // 70,800

    it.each<[InstallmentTerm, number]>([
      [3, Math.round(price / 3 + (price * INSURANCE_RATE) / 3)],
      [6, Math.round(price / 6 + (price * INSURANCE_RATE) / 6)],
      [9, Math.round(price / 9 + (price * INSURANCE_RATE) / 9)],
      [12, Math.round(price / 12 + (price * INSURANCE_RATE) / 12)],
    ])(
      'computes STUDENT term %i months with insurance and 0đ system fee',
      (term, expectedMonthly) => {
        const res = calculateInstallment({
          price,
          term,
          customerType: 'STUDENT',
          hasInsurance: true,
        });

        expect(res.systemFeePerMonth).toBe(0);
        expect(res.insuranceTotal).toBe(expectedInsuranceTotal);
        expect(res.monthlyPayment).toBe(expectedMonthly);
      }
    );

    it.each<[InstallmentTerm, number]>([
      [3, 4_000_000],
      [6, 2_000_000],
      [9, 1_333_333],
      [12, 1_000_000],
    ])(
      'computes STUDENT term %i months without insurance',
      (term, expectedMonthly) => {
        const res = calculateInstallment({
          price,
          term,
          customerType: 'STUDENT',
          hasInsurance: false,
        });

        expect(res.insuranceTotal).toBe(0);
        expect(res.insurancePerMonth).toBe(0);
        expect(res.systemFeePerMonth).toBe(0);
        expect(res.monthlyPayment).toBe(expectedMonthly);
      }
    );
  });

  describe('REGULAR (Khách thường) - all terms 3, 6, 9, 12', () => {
    const price = 18_000_000;

    it.each<[InstallmentTerm, number]>([
      [3, 0],
      [6, 0],
      [9, 22_000],
      [12, 33_000],
    ])(
      'applies exact system fee %i months (%i đ/tháng) with insurance',
      (term, expectedFee) => {
        const res = calculateInstallment({
          price,
          term,
          customerType: 'REGULAR',
          hasInsurance: true,
        });

        const exactMonthly =
          price / term + (price * INSURANCE_RATE) / term + expectedFee;

        expect(res.systemFeePerMonth).toBe(expectedFee);
        expect(res.monthlyPayment).toBe(Math.round(exactMonthly));
      }
    );

    it.each<[InstallmentTerm, number, number]>([
      [3, 0, 6_000_000],
      [6, 0, 3_000_000],
      [9, 22_000, 2_022_000],
      [12, 33_000, 1_533_000],
    ])(
      'computes REGULAR term %i months without insurance',
      (term, expectedFee, expectedMonthly) => {
        const res = calculateInstallment({
          price,
          term,
          customerType: 'REGULAR',
          hasInsurance: false,
        });

        expect(res.insuranceTotal).toBe(0);
        expect(res.insurancePerMonth).toBe(0);
        expect(res.systemFeePerMonth).toBe(expectedFee);
        expect(res.monthlyPayment).toBe(expectedMonthly);
      }
    );
  });

  describe('rounding accuracy (single round after summing exact components)', () => {
    it('rounds once after summing exact components rather than summing rounded components', () => {
      // P = 1,000,001, T = 3, hasInsurance = true
      // P/3 = 333,333.6666... (rounds to 333,334)
      // I = 5,900.0059 -> I/3 = 1,966.6686... (rounds to 1,967)
      // Sum of rounded components = 333,334 + 1,967 = 335,301 (WRONG)
      // Exact sum = 335,300.3353... -> Math.round = 335,300 (CORRECT)
      const res = calculateInstallment({
        price: 1_000_001,
        term: 3,
        customerType: 'STUDENT',
        hasInsurance: true,
      });

      expect(res.principalPerMonth).toBe(333_334);
      expect(res.insurancePerMonth).toBe(1_967);
      expect(res.monthlyPayment).toBe(335_300);
      expect(res.monthlyPayment).not.toBe(
        res.principalPerMonth + res.insurancePerMonth + res.systemFeePerMonth
      );
    });

    it('handles fractional rounding cleanly on 9-month REGULAR with insurance', () => {
      // P = 25,990,000, T = 9, REGULAR, insurance = true
      // P/9 = 2,887,777.7777...
      // I = 153,341 -> I/9 = 17,037.8888...
      // F = 22,000
      // Exact sum = 2,926,815.6666... -> rounds to 2,926,816
      const res = calculateInstallment({
        price: 25_990_000,
        term: 9,
        customerType: 'REGULAR',
        hasInsurance: true,
      });

      expect(res.monthlyPayment).toBe(2_926_816);
    });
  });

  describe('input guardrails', () => {
    it('throws for price = 0', () => {
      expect(() =>
        calculateInstallment({
          price: 0,
          term: 6,
          customerType: 'REGULAR',
          hasInsurance: true,
        })
      ).toThrow();
    });

    it('throws for negative price', () => {
      expect(() =>
        calculateInstallment({
          price: -5_000_000,
          term: 6,
          customerType: 'REGULAR',
          hasInsurance: true,
        })
      ).toThrow();
    });

    it('throws for non-integer price', () => {
      expect(() =>
        calculateInstallment({
          price: 10_000_000.5,
          term: 6,
          customerType: 'REGULAR',
          hasInsurance: true,
        })
      ).toThrow();
    });

    it('throws for price exceeding max limit (200,000,000)', () => {
      expect(() =>
        calculateInstallment({
          price: PRICE_LIMITS.MAX + 1,
          term: 12,
          customerType: 'REGULAR',
          hasInsurance: true,
        })
      ).toThrow();
    });

    it('accepts exact max boundary price (200,000,000)', () => {
      const res = calculateInstallment({
        price: PRICE_LIMITS.MAX,
        term: 12,
        customerType: 'REGULAR',
        hasInsurance: false,
      });
      expect(res.monthlyPayment).toBe(Math.round(200_000_000 / 12 + 33_000));
    });

    it('throws for unsupported installment term', () => {
      expect(() =>
        calculateInstallment({
          price: 10_000_000,
          term: 18 as InstallmentTerm,
          customerType: 'REGULAR',
          hasInsurance: true,
        })
      ).toThrow();
    });
  });

  describe('calculateAllTerms', () => {
    it('returns results for all 4 terms [3, 6, 9, 12] in order', () => {
      const results = calculateAllTerms({
        price: 15_000_000,
        customerType: 'REGULAR',
        hasInsurance: true,
      });

      expect(results.map((r) => r.term)).toEqual([3, 6, 9, 12]);
      expect(results[2]?.systemFeePerMonth).toBe(22_000);
      expect(results[3]?.systemFeePerMonth).toBe(33_000);
    });
  });
});
