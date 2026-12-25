'use client';

import { useLayoutEffect, useRef } from 'react';
import {
  AlertTriangle,
  Banknote,
  Cake,
  CheckCircle2,
  Clock,
  Info,
  Mail,
  Phone,
  ShieldCheck,
  Smartphone,
  User,
  XCircle,
} from 'lucide-react';
import { formatNumberWithDots } from '@/lib/formatCurrency';
import {
  APPROVED_LIMIT_BOUNDS,
  BIRTH_YEAR_LIMITS,
  CONSULTATION_STATUSES,
  CONSULTATION_STATUS_LABELS,
  CUSTOMER_TYPE_LABELS,
  INSURANCE_RATE_DISPLAY,
  PRICE_LIMITS,
  isApprovedStatus,
} from '@/lib/pricingConfig';
import {
  calculateAgeFromBirthYear,
  isValidApprovedLimit,
  isValidBirthYear,
  isValidGmail,
  isValidPhone,
  normalizePhone,
} from '@/lib/validations';
import type { ConsultationStatus, CustomerType } from '@/types/consultation';

export interface ConsultationFormState {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  birthYearText: string;
  birthYearValue: number | null;
  productName: string;
  priceText: string;
  priceValue: number | null;
  customerType: CustomerType;
  status: ConsultationStatus;
  approvedLimitText: string;
  approvedLimitValue: number | null;
  hasInsurance: boolean;
  consentGiven: boolean;
}

interface ConsultationFormProps {
  value: ConsultationFormState;
  onChange: (next: ConsultationFormState) => void;
  touched: Record<string, boolean>;
  onBlurField: (field: string) => void;
  serverFieldErrors?: Record<string, string>;
}

function formatPriceDigits(digits: string): string {
  const cleaned = digits.replace(/^0+/, '');
  if (!cleaned) return '';
  const num = Number.parseInt(cleaned, 10);
  if (!Number.isSafeInteger(num)) {
    // Fallback manual thousand grouping for oversized pasted numbers
    return cleaned.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
  return formatNumberWithDots(num);
}

function countDigitsBeforePosition(text: string, position: number): number {
  let count = 0;
  for (let i = 0; i < Math.min(position, text.length); i += 1) {
    const code = text.charCodeAt(i);
    if (code >= 48 && code <= 57) {
      count += 1;
    }
  }
  return count;
}

function findCaretPositionForDigitCount(
  formatted: string,
  targetDigits: number
): number {
  if (targetDigits <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < formatted.length; i += 1) {
    const code = formatted.charCodeAt(i);
    if (code >= 48 && code <= 57) {
      seen += 1;
      if (seen === targetDigits) {
        return i + 1;
      }
    }
  }
  return formatted.length;
}

export function ConsultationForm({
  value,
  onChange,
  touched,
  onBlurField,
  serverFieldErrors = {},
}: ConsultationFormProps) {
  const priceInputRef = useRef<HTMLInputElement | null>(null);
  const pendingCaretDigitsRef = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (pendingCaretDigitsRef.current === null || !priceInputRef.current) {
      return;
    }
    const targetDigits = pendingCaretDigitsRef.current;
    pendingCaretDigitsRef.current = null;
    const nextPos = findCaretPositionForDigitCount(value.priceText, targetDigits);
    try {
      priceInputRef.current.setSelectionRange(nextPos, nextPos);
    } catch {
      // Ignore if input is not focused or browser disallows selection range
    }
  }, [value.priceText]);

  function updateField<K extends keyof ConsultationFormState>(
    key: K,
    fieldVal: ConsultationFormState[K]
  ) {
    onChange({
      ...value,
      [key]: fieldVal,
    });
  }

  function handlePhoneChange(raw: string) {
    // Allow leading + for +84 while automatically stripping spaces/dots/dashes/other junk
    const trimmed = raw.trimStart();
    const hasLeadingPlus = trimmed.startsWith('+');
    const digitsOnly = trimmed.replace(/\D/g, '');
    const cleaned = hasLeadingPlus ? `+${digitsOnly}` : digitsOnly;
    updateField('customerPhone', cleaned.slice(0, 13));
  }

  function handlePhonePaste(rawPaste: string) {
    const normalized = normalizePhone(rawPaste);
    updateField('customerPhone', normalized.slice(0, 13));
  }

  function handleBirthYearChange(raw: string) {
    const digits = raw.replace(/\D/g, '').slice(0, 4);
    const parsed = digits.length === 4 ? Number.parseInt(digits, 10) : null;
    onChange({
      ...value,
      birthYearText: digits,
      birthYearValue: parsed !== null && Number.isInteger(parsed) ? parsed : null,
    });
  }

  function handleApprovedLimitChange(raw: string) {
    const cleanedDigits = raw.replace(/\D/g, '').replace(/^0+/, '').slice(0, 12);
    const formatted = formatPriceDigits(cleanedDigits);
    const parsedNum = cleanedDigits ? Number.parseInt(cleanedDigits, 10) : null;
    onChange({
      ...value,
      approvedLimitText: formatted,
      approvedLimitValue:
        parsedNum !== null && Number.isSafeInteger(parsedNum) ? parsedNum : null,
    });
  }

  function handlePriceChange(event: React.ChangeEvent<HTMLInputElement>) {
    const raw = event.target.value;
    const selectionStart = event.target.selectionStart ?? raw.length;
    const digitsBeforeCaret = countDigitsBeforePosition(raw, selectionStart);

    // Strip all non-digits and leading zeros
    const rawDigits = raw.replace(/\D/g, '');
    const leadingZerosCount =
      rawDigits.length - rawDigits.replace(/^0+/, '').length;
    const cleanedDigits = rawDigits.replace(/^0+/, '').slice(0, 12);

    const adjustedDigitsBeforeCaret = Math.max(
      0,
      digitsBeforeCaret - Math.min(digitsBeforeCaret, leadingZerosCount)
    );
    pendingCaretDigitsRef.current = Math.min(
      adjustedDigitsBeforeCaret,
      cleanedDigits.length
    );

    const formatted = formatPriceDigits(cleanedDigits);
    const parsedNum = cleanedDigits ? Number.parseInt(cleanedDigits, 10) : null;

    onChange({
      ...value,
      priceText: formatted,
      priceValue:
        parsedNum !== null && Number.isSafeInteger(parsedNum) ? parsedNum : null,
    });
  }

  function handleCustomerTypeChange(nextType: CustomerType) {
    if (nextType === value.customerType) return;
    onChange({
      ...value,
      customerType: nextType,
    });
  }

  const trimmedName = value.customerName.trim();
  const nameError =
    serverFieldErrors.customerName ??
    (touched.customerName && trimmedName.length < 2
      ? 'Vui lòng nhập tên khách hàng (tối thiểu 2 ký tự).'
      : null);

  const phoneTrimmed = value.customerPhone.trim();
  const showPhoneError = phoneTrimmed.length > 0 || touched.customerPhone;
  const phoneError =
    serverFieldErrors.customerPhone ??
    (showPhoneError && !phoneTrimmed
      ? 'Vui lòng nhập số điện thoại khách hàng.'
      : showPhoneError && !isValidPhone(phoneTrimmed)
        ? 'SĐT chưa đúng định dạng (10 số, đầu 03/05/07/08/09 hoặc +84).'
        : null);

  const emailTrimmed = value.customerEmail.trim();
  const showEmailError =
    value.customerType === 'STUDENT' && emailTrimmed.length > 0;
  const emailError =
    value.customerType === 'STUDENT'
      ? (serverFieldErrors.customerEmail ??
        (showEmailError && !isValidGmail(emailTrimmed)
          ? 'Chỉ chấp nhận địa chỉ @gmail.com (ví dụ: ten@gmail.com).'
          : null))
      : null;

  const currentYear = new Date().getFullYear();
  const birthYearTrimmed = value.birthYearText.trim();
  const hasValidBirthYear =
    birthYearTrimmed.length === 4 &&
    isValidBirthYear(value.birthYearValue, currentYear);
  const computedAge =
    hasValidBirthYear && value.birthYearValue !== null
      ? calculateAgeFromBirthYear(value.birthYearValue, currentYear)
      : null;
  const showBirthYearError =
    birthYearTrimmed.length === 4 ||
    (touched.birthYear && birthYearTrimmed.length > 0);
  const birthYearError =
    serverFieldErrors.birthYear ??
    (showBirthYearError && !hasValidBirthYear
      ? `Năm sinh phải gồm 4 số từ ${BIRTH_YEAR_LIMITS.MIN} đến ${currentYear}.`
      : null);

  const trimmedProduct = value.productName.trim();
  const productError =
    serverFieldErrors.productName ??
    (touched.productName && trimmedProduct.length < 2
      ? 'Vui lòng nhập tên sản phẩm (tối thiểu 2 ký tự).'
      : null);

  const isPriceOverMax =
    value.priceValue !== null && value.priceValue > PRICE_LIMITS.MAX;
  const priceError =
    serverFieldErrors.price ??
    (touched.price && (value.priceValue === null || value.priceValue < PRICE_LIMITS.MIN)
      ? 'Vui lòng nhập giá sản phẩm hợp lệ (lớn hơn 0 đ).'
      : null);

  const approvedLimitError = isApprovedStatus(value.status)
    ? (serverFieldErrors.approvedLimit ??
      (value.approvedLimitText.trim().length > 0 &&
      !isValidApprovedLimit(value.approvedLimitValue)
        ? `Hạn mức duyệt tối đa ${APPROVED_LIMIT_BOUNDS.MAX.toLocaleString('vi-VN')} đ.`
        : null))
    : null;

  return (
    <section
      aria-label="Thông tin tư vấn"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900 sm:text-lg">
          Thông tin tư vấn
        </h2>
        <span className="rounded-full bg-kredivo-light px-2.5 py-1 text-xs font-semibold text-kredivo-dark">
          Tự động tính
        </span>
      </div>

      {/* Customer Type Segmented Control */}
      <div className="mb-5">
        <span className="mb-2 block text-sm font-medium text-slate-700">
          Loại khách hàng
        </span>
        <div
          role="radiogroup"
          aria-label="Loại khách hàng"
          className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1"
        >
          {(['STUDENT', 'REGULAR'] as const).map((type) => {
            const active = value.customerType === type;
            return (
              <button
                key={type}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => handleCustomerTypeChange(type)}
                className={`min-h-[44px] rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-kredivo text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {CUSTOMER_TYPE_LABELS[type]}
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-xs text-slate-500">
          {value.customerType === 'STUDENT'
            ? 'HSSV: Miễn phí hệ thống 0 đ cho mọi kỳ hạn (3, 6, 9, 12 tháng).'
            : 'Khách thường: Miễn phí hệ thống kỳ 3 & 6 tháng; kỳ 9 tháng 22.000 đ/tháng; kỳ 12 tháng 33.000 đ/tháng.'}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Customer Name */}
        <div>
          <label
            htmlFor="customerName"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Tên khách hàng <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <User
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="customerName"
              name="customerName"
              type="text"
              autoComplete="name"
              placeholder="Nguyễn Văn A"
              maxLength={100}
              value={value.customerName}
              onChange={(e) => updateField('customerName', e.target.value)}
              onBlur={() => onBlurField('customerName')}
              aria-invalid={Boolean(nameError)}
              className={`min-h-[46px] w-full rounded-xl border bg-white pl-10 pr-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                nameError
                  ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                  : 'border-slate-300 focus:border-kredivo focus:ring-kredivo/20'
              }`}
            />
          </div>
          {nameError && (
            <p className="mt-1 text-xs font-medium text-red-600">{nameError}</p>
          )}
        </div>

        {/* Customer Phone */}
        <div>
          <label
            htmlFor="customerPhone"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Số điện thoại <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <Phone
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="customerPhone"
              name="customerPhone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="0912345678"
              value={value.customerPhone}
              onChange={(e) => handlePhoneChange(e.target.value)}
              onPaste={(e) => {
                e.preventDefault();
                handlePhonePaste(e.clipboardData.getData('text'));
              }}
              onBlur={() => onBlurField('customerPhone')}
              aria-invalid={Boolean(phoneError)}
              className={`min-h-[46px] w-full rounded-xl border bg-white pl-10 pr-3.5 text-base tabular-nums text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                phoneError
                  ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                  : 'border-slate-300 focus:border-kredivo focus:ring-kredivo/20'
              }`}
            />
          </div>
          {phoneError && (
            <p className="mt-1 text-xs font-medium text-red-600">{phoneError}</p>
          )}
        </div>

        {/* Gmail (ONLY shown when STUDENT) */}
        {value.customerType === 'STUDENT' && (
          <div className="sm:col-span-2">
            <label
              htmlFor="customerEmail"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Gmail HSSV <span className="font-normal text-slate-400">(không bắt buộc)</span>
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="customerEmail"
                name="customerEmail"
                type="email"
                inputMode="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="ten@gmail.com"
                value={value.customerEmail}
                onChange={(e) => updateField('customerEmail', e.target.value)}
                onBlur={() => onBlurField('customerEmail')}
                aria-invalid={Boolean(emailError)}
                className={`min-h-[46px] w-full rounded-xl border bg-white pl-10 pr-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  emailError
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                    : 'border-slate-300 focus:border-kredivo focus:ring-kredivo/20'
                }`}
              />
            </div>
            {emailError ? (
              <p className="mt-1 text-xs font-medium text-red-600">{emailError}</p>
            ) : (
              <p className="mt-1 text-xs text-slate-500">
                Có thể bỏ trống. Nếu nhập, chỉ nhận địa chỉ @gmail.com.
              </p>
            )}
          </div>
        )}

        {/* Birth Year -> Auto Age */}
        <div className="sm:col-span-2">
          <label
            htmlFor="birthYear"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Năm sinh <span className="font-normal text-slate-400">(không bắt buộc · tự tính tuổi)</span>
          </label>
          <div className="relative">
            <Cake
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="birthYear"
              name="birthYear"
              type="text"
              inputMode="numeric"
              maxLength={4}
              autoComplete="off"
              placeholder="Ví dụ: 2002"
              value={value.birthYearText}
              onChange={(e) => handleBirthYearChange(e.target.value)}
              onBlur={() => onBlurField('birthYear')}
              aria-invalid={Boolean(birthYearError)}
              className={`min-h-[46px] w-full rounded-xl border bg-white pl-10 pr-36 text-base font-semibold tabular-nums text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                birthYearError
                  ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                  : 'border-slate-300 focus:border-kredivo focus:ring-kredivo/20'
              }`}
            />
            {computedAge !== null && (
              <span
                className={`pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${
                  computedAge < 18
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {computedAge} tuổi{computedAge < 18 ? ' (<18)' : ''}
              </span>
            )}
          </div>
          {birthYearError && (
            <p className="mt-1 text-xs font-medium text-red-600">{birthYearError}</p>
          )}
        </div>

        {/* Product Name */}
        <div>
          <label
            htmlFor="productName"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Tên sản phẩm <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <Smartphone
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="productName"
              name="productName"
              type="text"
              placeholder="iPhone 16 Pro Max 256GB"
              maxLength={200}
              value={value.productName}
              onChange={(e) => updateField('productName', e.target.value)}
              onBlur={() => onBlurField('productName')}
              aria-invalid={Boolean(productError)}
              className={`min-h-[46px] w-full rounded-xl border bg-white pl-10 pr-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                productError
                  ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                  : 'border-slate-300 focus:border-kredivo focus:ring-kredivo/20'
              }`}
            />
          </div>
          {productError && (
            <p className="mt-1 text-xs font-medium text-red-600">{productError}</p>
          )}
        </div>

        {/* Product Price */}
        <div>
          <label
            htmlFor="productPrice"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Giá sản phẩm (VNĐ) <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <input
              ref={priceInputRef}
              id="productPrice"
              name="productPrice"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="Ví dụ: 25.990.000"
              value={value.priceText}
              onChange={handlePriceChange}
              onBlur={() => onBlurField('price')}
              aria-invalid={Boolean(priceError || isPriceOverMax)}
              className={`min-h-[46px] w-full rounded-xl border bg-white pl-3.5 pr-12 text-base font-semibold tabular-nums text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                isPriceOverMax
                  ? 'border-amber-400 focus:border-amber-500 focus:ring-amber-200'
                  : priceError
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                    : 'border-slate-300 focus:border-kredivo focus:ring-kredivo/20'
              }`}
            />
            <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
              đ
            </span>
          </div>

          {isPriceOverMax && (
            <div
              role="alert"
              className="mt-2 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                aria-hidden="true"
              />
              <span>
                Giá vượt mức tối đa{' '}
                <strong>{PRICE_LIMITS.MAX.toLocaleString('vi-VN')} đ</strong>. Bạn
                có nhập nhầm thêm số 0 không? Vui lòng kiểm tra lại.
              </span>
            </div>
          )}

          {!isPriceOverMax && priceError && (
            <p className="mt-1 text-xs font-medium text-red-600">{priceError}</p>
          )}
        </div>
      </div>

      {/* Consultation Approval Status */}
      <div className="mt-5">
        <span className="mb-2 block text-sm font-medium text-slate-700">
          Trạng thái hồ sơ
        </span>
        <div
          role="radiogroup"
          aria-label="Trạng thái hồ sơ"
          className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1"
        >
          {CONSULTATION_STATUSES.map((statusOption) => {
            const active = value.status === statusOption;
            const activeClass =
              statusOption === 'APPROVED'
                ? 'bg-emerald-600 text-white shadow-sm'
                : statusOption === 'APPROVED_UNUSED'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'bg-kredivo text-white shadow-sm';
            return (
              <button
                key={statusOption}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => updateField('status', statusOption)}
                className={`inline-flex min-h-[44px] items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-bold transition-colors sm:text-sm ${
                  active
                    ? activeClass
                    : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
                }`}
              >
                {statusOption === 'APPROVED' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : statusOption === 'APPROVED_UNUSED' ? (
                  <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">{CONSULTATION_STATUS_LABELS[statusOption]}</span>
              </button>
            );
          })}
        </div>
        {value.status === 'APPROVED_UNUSED' && (
          <p className="mt-1.5 text-xs text-sky-700">
            Dành cho khách <strong>đã duyệt hạn mức nhưng chưa dùng</strong> hoặc <strong>không đủ hạn mức</strong>.
          </p>
        )}

        {/* Approved Credit Limit Input (shown for APPROVED & APPROVED_UNUSED) */}
        {isApprovedStatus(value.status) && (
          <div
            className={`mt-3 rounded-xl border p-3.5 ${
              value.status === 'APPROVED_UNUSED'
                ? 'border-sky-200 bg-sky-50/70'
                : 'border-emerald-200 bg-emerald-50/70'
            }`}
          >
            <label
              htmlFor="approvedLimit"
              className={`mb-1.5 flex items-center gap-1.5 text-sm font-semibold ${
                value.status === 'APPROVED_UNUSED'
                  ? 'text-sky-900'
                  : 'text-emerald-900'
              }`}
            >
              <Banknote
                className={`h-4 w-4 ${
                  value.status === 'APPROVED_UNUSED'
                    ? 'text-sky-600'
                    : 'text-emerald-600'
                }`}
                aria-hidden="true"
              />
              <span>Hạn mức được duyệt (VNĐ)</span>
              <span className="font-normal opacity-75">(không bắt buộc)</span>
            </label>
            <div className="relative">
              <input
                id="approvedLimit"
                name="approvedLimit"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="Ví dụ: 15.000.000"
                value={value.approvedLimitText}
                onChange={(e) => handleApprovedLimitChange(e.target.value)}
                aria-invalid={Boolean(approvedLimitError)}
                className={`min-h-[44px] w-full rounded-xl border bg-white pl-3.5 pr-12 text-base font-semibold tabular-nums text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  approvedLimitError
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                    : value.status === 'APPROVED_UNUSED'
                      ? 'border-sky-300 focus:border-sky-500 focus:ring-sky-200'
                      : 'border-emerald-300 focus:border-emerald-500 focus:ring-emerald-200'
                }`}
              />
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                đ
              </span>
            </div>
            {approvedLimitError && (
              <p className="mt-1 text-xs font-medium text-red-600">
                {approvedLimitError}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Insurance Option */}
      <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
        <label className="flex min-h-[44px] cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={value.hasInsurance}
            onChange={(e) => updateField('hasInsurance', e.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 rounded border-slate-300 accent-kredivo"
          />
          <div className="flex-1">
            <span className="block text-sm font-semibold text-slate-900">
              Kèm bảo hiểm KV {INSURANCE_RATE_DISPLAY}/tháng
            </span>
            <span className="mt-0.5 flex items-start gap-1.5 text-xs text-slate-600">
              <Info
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-kredivo-dark"
                aria-hidden="true"
              />
              <span>
                Phí bảo hiểm là khoản riêng biệt (số tiền vay × {INSURANCE_RATE_DISPLAY}
                /tháng). Nhân viên cần xác nhận rõ với khách hàng trước khi chọn.
              </span>
            </span>
          </div>
        </label>
      </div>

      {/* Personal Data Consent Checkbox */}
      <div
        className={`mt-3 rounded-xl border p-3.5 transition-colors ${
          value.consentGiven
            ? 'border-kredivo-border bg-kredivo-light/40'
            : 'border-amber-200 bg-amber-50/60'
        }`}
      >
        <label className="flex min-h-[44px] cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={value.consentGiven}
            onChange={(e) => updateField('consentGiven', e.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 rounded border-slate-300 accent-kredivo"
          />
          <div className="flex-1">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-kredivo-dark"
                aria-hidden="true"
              />
              <span>
                Khách hàng đồng ý cho lưu thông tin liên hệ (tên, SĐT, Gmail) phục
                vụ tư vấn
              </span>
            </span>
            {!value.consentGiven && (
              <p className="mt-1 text-xs text-amber-800">
                Nút <strong>LƯU CHỐT</strong> đang tạm khóa. Vui lòng hỏi ý kiến
                và tick xác nhận khi khách đồng ý.
              </p>
            )}
          </div>
        </label>
        {serverFieldErrors.consentGiven && (
          <p className="mt-1.5 text-xs font-medium text-red-600">
            {serverFieldErrors.consentGiven}
          </p>
        )}
      </div>
    </section>
  );
}
