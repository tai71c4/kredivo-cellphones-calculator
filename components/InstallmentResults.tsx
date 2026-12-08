'use client';

import { useMemo } from 'react';
import {
  AlertCircle,
  Calculator,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { InstallmentCard } from '@/components/InstallmentCard';
import { calculateAllTerms, isValidProductPrice } from '@/lib/calculations';
import { formatVND } from '@/lib/formatCurrency';
import { PRICE_LIMITS } from '@/lib/pricingConfig';
import type {
  ConsultationDTO,
  CustomerType,
  InstallmentTerm,
} from '@/types/consultation';

interface SaveErrorState {
  term: InstallmentTerm;
  message: string;
  canRetry: boolean;
}

interface SaveSuccessState {
  item: ConsultationDTO;
  deduplicated: boolean;
}

interface InstallmentResultsProps {
  price: number | null;
  customerType: CustomerType;
  hasInsurance: boolean;
  missingFields: string[];
  savingTerm: InstallmentTerm | null;
  saveSuccess: SaveSuccessState | null;
  saveError: SaveErrorState | null;
  onSaveTerm: (term: InstallmentTerm) => void;
  onRetrySave: () => void;
}

export function InstallmentResults({
  price,
  customerType,
  hasInsurance,
  missingFields,
  savingTerm,
  saveSuccess,
  saveError,
  onSaveTerm,
  onRetrySave,
}: InstallmentResultsProps) {
  const validPrice = isValidProductPrice(price);

  const results = useMemo(() => {
    if (!validPrice || price === null) return [];
    return calculateAllTerms({
      price,
      customerType,
      hasInsurance,
    });
  }, [validPrice, price, customerType, hasInsurance]);

  const canSave = validPrice && missingFields.length === 0;

  return (
    <section aria-label="Kết quả tính toán trả góp" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 sm:text-lg">
          <Calculator className="h-5 w-5 text-kredivo" aria-hidden="true" />
          <span>Bảng tính trả góp (4 kỳ hạn)</span>
        </h2>
        {validPrice && price !== null && (
          <span className="text-xs font-medium tabular-nums text-slate-500">
            Giá máy: {formatVND(price)}
          </span>
        )}
      </div>

      {/* Save Success Banner */}
      {saveSuccess && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900"
        >
          <CheckCircle2
            className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">
              {saveSuccess.deduplicated
                ? 'Phiếu tư vấn này đã được lưu trước đó (đã chống lưu trùng).'
                : 'Đã lưu chốt tư vấn thành công!'}
            </p>
            <p className="mt-0.5 text-xs text-emerald-800">
              Khách <strong>{saveSuccess.item.customerName}</strong> · Kỳ hạn{' '}
              <strong>{saveSuccess.item.selectedTerm} tháng</strong> · Góp{' '}
              <strong className="tabular-nums">
                {formatVND(saveSuccess.item.monthlyPayment)}/tháng
              </strong>
              . Thông tin trên form vẫn được giữ nguyên.
            </p>
          </div>
        </div>
      )}

      {/* Save Error Banner with Idempotent Retry */}
      {saveError && (
        <div
          role="alert"
          className="flex flex-col gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-900 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-red-600"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">
                Lưu kỳ hạn {saveError.term} tháng thất bại
              </p>
              <p className="mt-0.5 text-xs text-red-800">{saveError.message}</p>
            </div>
          </div>
          {saveError.canRetry && (
            <button
              type="button"
              disabled={savingTerm !== null}
              onClick={onRetrySave}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thử lại</span>
            </button>
          )}
        </div>
      )}

      {/* Empty / Invalid Price Guidance */}
      {!validPrice ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center">
          <p className="text-sm font-semibold text-slate-700">
            {price !== null && price > PRICE_LIMITS.MAX
              ? `Giá sản phẩm đang vượt mức tối đa ${PRICE_LIMITS.MAX.toLocaleString('vi-VN')} đ.`
              : 'Nhập giá sản phẩm để xem ngay số tiền góp cho 4 kỳ hạn (3, 6, 9, 12 tháng).'}
          </p>
          {missingFields.length > 0 && (
            <p className="mt-2 text-xs text-slate-500">
              Còn thiếu: <span className="font-medium">{missingFields.join(', ')}</span>
            </p>
          )}
        </div>
      ) : (
        <>
          {/* Missing info callout when price is valid but save requirements incomplete */}
          {missingFields.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              <span className="font-semibold">Để mở khóa nút LƯU CHỐT, cần bổ sung: </span>
              <span>{missingFields.join(' · ')}</span>
            </div>
          )}

          {/* 4 Term Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {results.map((result) => (
              <InstallmentCard
                key={result.term}
                result={result}
                canSave={canSave}
                isSaving={savingTerm === result.term}
                isAnySaving={savingTerm !== null}
                isLastSaved={saveSuccess?.item.selectedTerm === result.term}
                onSave={onSaveTerm}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
