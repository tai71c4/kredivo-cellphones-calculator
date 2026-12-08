'use client';

import { useState } from 'react';
import {
  Calendar,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Phone,
  Shield,
  Smartphone,
} from 'lucide-react';
import { formatDateTimeVN, formatVND } from '@/lib/formatCurrency';
import {
  CUSTOMER_TYPE_LABELS,
  INSURANCE_RATE_DISPLAY,
} from '@/lib/pricingConfig';
import type { ConsultationDTO } from '@/types/consultation';

interface HistoryCardProps {
  item: ConsultationDTO;
}

export function HistoryCard({ item }: HistoryCardProps) {
  const [revealedPhone, setRevealedPhone] = useState<string | null>(null);
  const [loadingPhone, setLoadingPhone] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);

  async function handleTogglePhone() {
    if (revealedPhone) {
      setRevealedPhone(null);
      setPhoneError(null);
      return;
    }

    setLoadingPhone(true);
    setPhoneError(null);
    try {
      const response = await fetch(`/api/consultations/${item.id}/phone`, {
        method: 'GET',
        cache: 'no-store',
      });
      const data = (await response.json().catch(() => ({}))) as {
        customerPhone?: string;
        error?: string;
      };
      if (!response.ok || !data.customerPhone) {
        setPhoneError(data.error ?? 'Không thể xem số điện thoại.');
        return;
      }
      setRevealedPhone(data.customerPhone);
    } catch {
      setPhoneError('Lỗi mạng khi tải số điện thoại.');
    } finally {
      setLoadingPhone(false);
    }
  }

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      {/* Header row */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-slate-900">
              {item.customerName}
            </h3>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                item.customerType === 'STUDENT'
                  ? 'bg-kredivo-light text-kredivo-dark'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {CUSTOMER_TYPE_LABELS[item.customerType]}
            </span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            {revealedPhone ? (
              <a
                href={`tel:${revealedPhone}`}
                className="font-semibold tabular-nums text-kredivo-dark underline decoration-kredivo/40 underline-offset-2"
              >
                {revealedPhone}
              </a>
            ) : (
              <span className="font-medium tabular-nums text-slate-700">
                {item.customerPhoneMasked}
              </span>
            )}
            <button
              type="button"
              onClick={handleTogglePhone}
              disabled={loadingPhone}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
            >
              {loadingPhone ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : revealedPhone ? (
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{revealedPhone ? 'Ẩn SĐT' : 'Xem SĐT'}</span>
            </button>
          </div>
          {phoneError && (
            <p className="mt-1 text-xs text-red-600">{phoneError}</p>
          )}

          {item.customerType === 'STUDENT' && item.customerEmail && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
              <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span className="break-all">{item.customerEmail}</span>
            </p>
          )}
        </div>

        <div className="rounded-xl bg-kredivo-light/60 px-3 py-2 text-right">
          <p className="text-[11px] font-medium text-slate-600">
            Góp {item.selectedTerm} tháng
          </p>
          <p className="text-lg font-extrabold tabular-nums text-kredivo-dark">
            {formatVND(item.monthlyPayment)}
            <span className="text-xs font-medium text-slate-500">/th</span>
          </p>
        </div>
      </div>

      {/* Product & Insurance details */}
      <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-sm">
        <div className="flex items-start justify-between gap-3">
          <p className="flex items-start gap-1.5 font-medium text-slate-800">
            <Smartphone
              className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
              aria-hidden="true"
            />
            <span>{item.productName}</span>
          </p>
          <span className="shrink-0 font-semibold tabular-nums text-slate-900">
            {formatVND(item.price)}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Shield className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            {item.hasInsurance
              ? `Có bảo hiểm KV ${INSURANCE_RATE_DISPLAY}/tháng`
              : 'Không bảo hiểm'}
          </span>

          <span className="inline-flex items-center gap-1 tabular-nums">
            <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>{formatDateTimeVN(item.createdAt)}</span>
            <span className="text-slate-300">·</span>
            <span>NV: {item.staffId}</span>
          </span>
        </div>
      </div>
    </article>
  );
}
