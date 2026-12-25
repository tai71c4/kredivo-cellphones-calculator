'use client';

import { CheckCircle2, Loader2 } from 'lucide-react';
import { formatVND } from '@/lib/formatCurrency';
import type {
  InstallmentCalculationResult,
  InstallmentTerm,
} from '@/types/consultation';

interface InstallmentCardProps {
  result: InstallmentCalculationResult;
  canSave: boolean;
  isSaving: boolean;
  isAnySaving: boolean;
  isLastSaved: boolean;
  onSave: (term: InstallmentTerm) => void;
}

export function InstallmentCard({
  result,
  canSave,
  isSaving,
  isAnySaving,
  isLastSaved,
  onSave,
}: InstallmentCardProps) {
  const buttonDisabled = !canSave || isAnySaving;

  return (
    <article
      className={`flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-sm transition-colors ${
        isLastSaved
          ? 'border-emerald-400 ring-1 ring-emerald-200'
          : 'border-slate-200'
      }`}
    >
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 min-w-[32px] items-center justify-center rounded-lg bg-kredivo-light px-2 text-sm font-bold text-kredivo-dark">
              {result.term}T
            </span>
            <h3 className="text-base font-bold text-slate-900">
              Kỳ hạn {result.term} tháng
            </h3>
          </div>
          {result.systemFeePerMonth === 0 ? (
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              0đ phí HT
            </span>
          ) : (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
              Có phí HT
            </span>
          )}
        </div>

        <dl className="space-y-2 border-y border-slate-100 py-3 text-sm">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-slate-500">Tiền gốc / tháng</dt>
            <dd className="font-medium tabular-nums text-slate-800">
              {formatVND(result.principalPerMonth)}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-2">
            <dt className="text-slate-500">Phí bảo hiểm / tháng</dt>
            <dd className="font-medium tabular-nums text-slate-800">
              {result.hasInsurance ? (
                formatVND(result.insurancePerMonth)
              ) : (
                <span className="text-slate-400">0 đ (Không chọn)</span>
              )}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-2">
            <dt className="text-slate-500">Phí hệ thống / tháng</dt>
            <dd className="font-medium tabular-nums text-slate-800">
              {formatVND(result.systemFeePerMonth)}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
            <dt className="text-slate-600 font-medium">Tổng số tiền vay</dt>
            <dd className="font-bold tabular-nums text-slate-900">
              {formatVND(result.price)}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-2">
            <dt className="text-slate-500">Tổng trả cả kỳ ({result.term}T)</dt>
            <dd className="font-semibold tabular-nums text-slate-800">
              {formatVND(result.totalPayable)}
            </dd>
          </div>
        </dl>

        <div className="mt-3 rounded-xl bg-kredivo-light/60 px-3.5 py-3">
          <p className="text-xs font-medium text-slate-600">
            Tổng tiền góp mỗi tháng
          </p>
          <p className="mt-0.5 text-2xl font-extrabold tracking-tight tabular-nums text-kredivo-dark">
            {formatVND(result.monthlyPayment)}
          </p>
        </div>
      </div>

      <button
        type="button"
        disabled={buttonDisabled}
        onClick={() => onSave(result.term)}
        className={`mt-4 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-kredivo/40 ${
          buttonDisabled
            ? 'cursor-not-allowed bg-slate-100 text-slate-400'
            : 'bg-kredivo text-white hover:bg-kredivo-dark active:bg-kredivo-dark'
        }`}
      >
        {isSaving ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Đang lưu...</span>
          </>
        ) : isLastSaved ? (
          <>
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>LƯU CHỐT ({result.term} tháng)</span>
          </>
        ) : (
          <span>LƯU CHỐT</span>
        )}
      </button>
    </article>
  );
}
