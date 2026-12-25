'use client';

import { useState } from 'react';
import {
  Banknote,
  Cake,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Phone,
  Shield,
  Smartphone,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  formatDateTimeVN,
  formatNumberWithDots,
  formatVND,
} from '@/lib/formatCurrency';
import {
  APPROVED_LIMIT_BOUNDS,
  CONSULTATION_STATUS_LABELS,
  CUSTOMER_TYPE_LABELS,
  INSURANCE_RATE_DISPLAY,
  isApprovedStatus,
} from '@/lib/pricingConfig';
import {
  calculateAgeFromBirthYear,
  isValidApprovedLimit,
} from '@/lib/validations';
import type { ConsultationDTO, ConsultationStatus } from '@/types/consultation';

interface HistoryCardProps {
  item: ConsultationDTO;
  onStatusUpdated?: (updated: ConsultationDTO) => void;
  onUnauthorized?: () => void;
}

const STATUS_BADGE_CLASS: Record<ConsultationStatus, string> = {
  APPROVED: 'border border-emerald-200 bg-emerald-50 text-emerald-700',
  APPROVED_UNUSED: 'border border-sky-200 bg-sky-50 text-sky-700',
  REJECTED: 'border border-red-200 bg-red-50 text-red-700',
};

export function HistoryCard({
  item,
  onStatusUpdated,
  onUnauthorized,
}: HistoryCardProps) {
  const [revealedPhone, setRevealedPhone] = useState<string | null>(null);
  const [loadingPhone, setLoadingPhone] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState<ConsultationStatus | null>(
    null
  );
  const [editingTargetStatus, setEditingTargetStatus] = useState<
    'APPROVED' | 'APPROVED_UNUSED' | null
  >(null);
  const [limitText, setLimitText] = useState('');
  const [limitValue, setLimitValue] = useState<number | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const totalPayable =
    item.price + item.insuranceTotal + item.systemFeePerMonth * item.selectedTerm;

  function openApproveLimitEditor(targetStatus: 'APPROVED' | 'APPROVED_UNUSED') {
    setStatusError(null);
    if (typeof item.approvedLimit === 'number') {
      setLimitText(formatNumberWithDots(item.approvedLimit));
      setLimitValue(item.approvedLimit);
    } else {
      setLimitText('');
      setLimitValue(null);
    }
    setEditingTargetStatus(targetStatus);
  }

  function handleLimitInputChange(raw: string) {
    const cleaned = raw.replace(/\D/g, '').replace(/^0+/, '').slice(0, 12);
    const num = cleaned ? Number.parseInt(cleaned, 10) : null;
    setLimitText(
      num !== null && Number.isSafeInteger(num) ? formatNumberWithDots(num) : ''
    );
    setLimitValue(num !== null && Number.isSafeInteger(num) ? num : null);
    setStatusError(null);
  }

  async function submitStatusUpdate(
    nextStatus: ConsultationStatus,
    approvedLimit?: number | null
  ) {
    if (updatingStatus !== null) return;
    if (
      isApprovedStatus(nextStatus) &&
      approvedLimit !== undefined &&
      approvedLimit !== null &&
      !isValidApprovedLimit(approvedLimit)
    ) {
      setStatusError(
        `Hạn mức duyệt tối đa ${APPROVED_LIMIT_BOUNDS.MAX.toLocaleString('vi-VN')} đ.`
      );
      return;
    }

    setUpdatingStatus(nextStatus);
    setStatusError(null);
    try {
      const response = await fetch(`/api/consultations/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: nextStatus,
          ...(isApprovedStatus(nextStatus)
            ? { approvedLimit: approvedLimit ?? null }
            : {}),
        }),
      });

      if (response.status === 401) {
        onUnauthorized?.();
        return;
      }

      const data = (await response.json().catch(() => ({}))) as {
        item?: ConsultationDTO;
        error?: string;
      };
      if (!response.ok || !data.item) {
        setStatusError(data.error ?? 'Không thể cập nhật trạng thái.');
        return;
      }
      setEditingTargetStatus(null);
      onStatusUpdated?.(data.item);
    } catch {
      setStatusError('Lỗi mạng khi cập nhật trạng thái.');
    } finally {
      setUpdatingStatus(null);
    }
  }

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
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_BADGE_CLASS[item.status]}`}
            >
              {item.status === 'APPROVED' ? (
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              ) : item.status === 'APPROVED_UNUSED' ? (
                <Clock className="h-3 w-3" aria-hidden="true" />
              ) : (
                <XCircle className="h-3 w-3" aria-hidden="true" />
              )}
              <span>{CONSULTATION_STATUS_LABELS[item.status]}</span>
            </span>
          </div>

          {isApprovedStatus(item.status) && typeof item.approvedLimit === 'number' && (
            <p
              className={`mt-1.5 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums ${
                item.status === 'APPROVED_UNUSED'
                  ? 'bg-sky-50 text-sky-800'
                  : 'bg-emerald-50 text-emerald-800'
              }`}
            >
              <Banknote
                className={`h-3.5 w-3.5 shrink-0 ${
                  item.status === 'APPROVED_UNUSED'
                    ? 'text-sky-600'
                    : 'text-emerald-600'
                }`}
                aria-hidden="true"
              />
              <span>Hạn mức duyệt: {formatVND(item.approvedLimit)}</span>
            </p>
          )}

          {typeof item.birthYear === 'number' && (
            <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-slate-600 tabular-nums">
              <Cake className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span>
                Năm sinh: <strong className="text-slate-800">{item.birthYear}</strong> (
                <strong className="text-slate-800">
                  {calculateAgeFromBirthYear(item.birthYear)} tuổi
                </strong>
                )
              </span>
            </p>
          )}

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

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-slate-600">
            <Wallet className="h-3.5 w-3.5 text-kredivo" aria-hidden="true" />
            <span>
              Tổng vay: <strong className="text-slate-900">{formatVND(item.price)}</strong>
            </span>
          </span>
          <span className="text-slate-600">
            Tổng trả ({item.selectedTerm}T):{' '}
            <strong className="text-slate-900">{formatVND(totalPayable)}</strong>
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

        {/* Quick Approval Status Update */}
        <div className="mt-2.5 border-t border-slate-100 pt-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500">
              Trạng thái hồ sơ:
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={updatingStatus !== null}
                onClick={() => openApproveLimitEditor('APPROVED')}
                className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors disabled:opacity-60 ${
                  item.status === 'APPROVED'
                    ? 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700'
                }`}
              >
                {updatingStatus === 'APPROVED' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {item.status === 'APPROVED' ? 'Đã duyệt · HM' : 'Đã duyệt'}
                </span>
              </button>

              <button
                type="button"
                disabled={updatingStatus !== null}
                onClick={() => openApproveLimitEditor('APPROVED_UNUSED')}
                className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors disabled:opacity-60 ${
                  item.status === 'APPROVED_UNUSED'
                    ? 'border-sky-600 bg-sky-600 text-white hover:bg-sky-700'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-sky-50 hover:text-sky-700'
                }`}
              >
                {updatingStatus === 'APPROVED_UNUSED' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Duyệt · Chưa dùng</span>
              </button>

              <button
                type="button"
                disabled={updatingStatus !== null || item.status === 'REJECTED'}
                onClick={() => {
                  setEditingTargetStatus(null);
                  void submitStatusUpdate('REJECTED');
                }}
                className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors disabled:opacity-60 ${
                  item.status === 'REJECTED'
                    ? 'border-kredivo bg-kredivo text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-red-50 hover:text-kredivo'
                }`}
              >
                {updatingStatus === 'REJECTED' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Từ chối</span>
              </button>
            </div>
          </div>

          {editingTargetStatus && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submitStatusUpdate(editingTargetStatus, limitValue);
              }}
              className={`mt-2.5 rounded-xl border p-3 ${
                editingTargetStatus === 'APPROVED_UNUSED'
                  ? 'border-sky-200 bg-sky-50/80'
                  : 'border-emerald-200 bg-emerald-50/80'
              }`}
            >
              <label
                htmlFor={`approve-limit-${item.id}`}
                className={`mb-1.5 block text-xs font-bold ${
                  editingTargetStatus === 'APPROVED_UNUSED'
                    ? 'text-sky-900'
                    : 'text-emerald-900'
                }`}
              >
                {editingTargetStatus === 'APPROVED_UNUSED'
                  ? 'Duyệt · Chưa dùng / thiếu hạn mức — nhập hạn mức được duyệt (VNĐ):'
                  : 'Nhập hạn mức được duyệt (VNĐ):'}
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <input
                    id={`approve-limit-${item.id}`}
                    type="text"
                    inputMode="numeric"
                    autoFocus
                    placeholder="Ví dụ: 15.000.000"
                    value={limitText}
                    onChange={(e) => handleLimitInputChange(e.target.value)}
                    disabled={updatingStatus !== null}
                    className={`min-h-[40px] w-full rounded-lg border bg-white pl-3 pr-9 text-sm font-semibold tabular-nums text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                      editingTargetStatus === 'APPROVED_UNUSED'
                        ? 'border-sky-300 focus:border-sky-500 focus:ring-sky-200'
                        : 'border-emerald-300 focus:border-emerald-500 focus:ring-emerald-200'
                    }`}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                    đ
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="submit"
                    disabled={updatingStatus !== null}
                    className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-lg px-3.5 text-xs font-bold text-white disabled:opacity-60 sm:flex-none ${
                      editingTargetStatus === 'APPROVED_UNUSED'
                        ? 'bg-sky-600 hover:bg-sky-700'
                        : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                  >
                    {updatingStatus === editingTargetStatus && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    )}
                    <span>
                      {editingTargetStatus === 'APPROVED_UNUSED'
                        ? 'Lưu chưa dùng'
                        : 'Lưu đã duyệt'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={updatingStatus !== null}
                    onClick={() => {
                      setEditingTargetStatus(null);
                      setStatusError(null);
                    }}
                    className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Hủy
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
        {statusError && (
          <p className="mt-1 text-xs font-medium text-red-600">{statusError}</p>
        )}
      </div>
    </article>
  );
}
