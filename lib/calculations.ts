import {
  CUSTOMER_TYPES,
  INSURANCE_RATE,
  PRICE_LIMITS,
  SUPPORTED_TERMS,
  SYSTEM_FEE_PER_MONTH,
} from '@/lib/pricingConfig';
import type {
  CustomerType,
  InstallmentCalculationInput,
  InstallmentCalculationResult,
  InstallmentTerm,
} from '@/types/consultation';

export function isSupportedTerm(term: unknown): term is InstallmentTerm {
  return (
    typeof term === 'number' &&
    Number.isInteger(term) &&
    (SUPPORTED_TERMS as readonly number[]).includes(term)
  );
}

export function isValidCustomerType(value: unknown): value is CustomerType {
  return (
    typeof value === 'string' &&
    (CUSTOMER_TYPES as readonly string[]).includes(value)
  );
}

export function isValidProductPrice(price: unknown): price is number {
  return (
    typeof price === 'number' &&
    Number.isFinite(price) &&
    Number.isInteger(price) &&
    price >= PRICE_LIMITS.MIN &&
    price <= PRICE_LIMITS.MAX
  );
}

/**
 * Computes installment details for a single term.
 *
 * Formula:
 * - Monthly Insurance (I_m) = hasInsurance ? P * INSURANCE_RATE : 0
 * - Total Insurance (I_total) = I_m * T
 * - Monthly Payment = (P / T) + I_m + F
 * - monthlyPayment = Math.round(Monthly Payment)  (rounded ONCE after summing exact components)
 *
 * Individual component values returned for display/storage are rounded independently,
 * and monthlyPayment is NEVER recalculated from those rounded components.
 */
export function calculateInstallment(
  input: InstallmentCalculationInput
): InstallmentCalculationResult {
  const { price, term, customerType, hasInsurance } = input;

  if (!isValidProductPrice(price)) {
    throw new Error(
      `Giá sản phẩm không hợp lệ. Phải là số nguyên từ ${PRICE_LIMITS.MIN} đến ${PRICE_LIMITS.MAX}.`
    );
  }

  if (!isSupportedTerm(term)) {
    throw new Error(
      `Kỳ hạn không hợp lệ. Chỉ hỗ trợ các kỳ hạn: ${SUPPORTED_TERMS.join(', ')} tháng.`
    );
  }

  if (!isValidCustomerType(customerType)) {
    throw new Error('Loại khách hàng không hợp lệ.');
  }

  if (typeof hasInsurance !== 'boolean') {
    throw new Error('Trạng thái bảo hiểm không hợp lệ.');
  }

  const principalPerMonthExact = price / term;
  const insurancePerMonthExact = hasInsurance ? price * INSURANCE_RATE : 0;
  const insuranceTotalExact = insurancePerMonthExact * term;
  const systemFeePerMonth = SYSTEM_FEE_PER_MONTH[customerType][term];

  const monthlyPaymentExact =
    principalPerMonthExact + insurancePerMonthExact + systemFeePerMonth;
  const totalPayableExact =
    price + insuranceTotalExact + systemFeePerMonth * term;

  return {
    term,
    price,
    customerType,
    hasInsurance,
    principalPerMonth: Math.round(principalPerMonthExact),
    insuranceTotal: Math.round(insuranceTotalExact),
    insurancePerMonth: Math.round(insurancePerMonthExact),
    systemFeePerMonth,
    monthlyPayment: Math.round(monthlyPaymentExact),
    totalPayable: Math.round(totalPayableExact),
  };
}

/**
 * Computes installment details across all supported terms [3, 6, 9, 12].
 */
export function calculateAllTerms(params: {
  price: number;
  customerType: CustomerType;
  hasInsurance: boolean;
}): InstallmentCalculationResult[] {
  return SUPPORTED_TERMS.map((term) =>
    calculateInstallment({
      price: params.price,
      term,
      customerType: params.customerType,
      hasInsurance: params.hasInsurance,
    })
  );
}
