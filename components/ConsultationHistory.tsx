'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
  RefreshCw,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import { HistoryCard } from '@/components/HistoryCard';
import { formatVND } from '@/lib/formatCurrency';
import {
  CONSULTATION_STATUSES,
  CONSULTATION_STATUS_LABELS,
} from '@/lib/pricingConfig';
import type {
  ConsultationDTO,
  ConsultationListResponse,
  ConsultationStatus,
} from '@/types/consultation';

interface ConsultationHistoryProps {
  refreshSignal: number;
  onUnauthorized: () => void;
}

export function ConsultationHistory({
  refreshSignal,
  onUnauthorized,
}: ConsultationHistoryProps) {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ConsultationStatus | 'ALL'>('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState<10 | 20>(10);

  const [items, setItems] = useState<ConsultationDTO[]>([]);
  const [total, setTotal] = useState(0);
  const [totalLoanAmount, setTotalLoanAmount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isFirstSearchEffectRef = useRef(true);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Debounce search query by 300ms (skip initial mount to avoid double-fetching)
  useEffect(() => {
    if (isFirstSearchEffectRef.current) {
      isFirstSearchEffectRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Reset to page 1 when a new consultation is saved
  useEffect(() => {
    if (refreshSignal > 0) {
      setPage(1);
    }
  }, [refreshSignal]);

  const fetchHistory = useCallback(async () => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (debouncedQuery) params.set('q', debouncedQuery);
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);

      const response = await fetch(`/api/consultations?${params.toString()}`, {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      });

      if (response.status === 401) {
        onUnauthorized();
        return;
      }

      const data = (await response.json().catch(() => ({}))) as Partial<ConsultationListResponse> & {
        error?: string;
      };

      if (!response.ok) {
        setError(data.error ?? 'Không thể tải lịch sử tư vấn.');
        return;
      }

      setItems(Array.isArray(data.items) ? data.items : []);
      setTotal(typeof data.total === 'number' ? data.total : 0);
      setTotalLoanAmount(
        typeof data.totalLoanAmount === 'number' ? data.totalLoanAmount : 0
      );
      setTotalPages(typeof data.totalPages === 'number' ? data.totalPages : 1);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      setError('Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.');
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [page, limit, debouncedQuery, statusFilter, fromDate, toDate, onUnauthorized]);

  useEffect(() => {
    void fetchHistory();
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [fetchHistory, refreshSignal]);

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    statusFilter !== 'ALL' ||
    fromDate.length > 0 ||
    toDate.length > 0;

  function handleResetFilters() {
    setSearchInput('');
    setDebouncedQuery('');
    setStatusFilter('ALL');
    setFromDate('');
    setToDate('');
    setPage(1);
  }

  const handleStatusUpdated = useCallback(
    (updated: ConsultationDTO) => {
      if (statusFilter !== 'ALL' && updated.status !== statusFilter) {
        void fetchHistory();
        return;
      }
      setItems((prev) =>
        prev.map((entry) => (entry.id === updated.id ? updated : entry))
      );
    },
    [statusFilter, fetchHistory]
  );

  return (
    <section aria-label="Lịch sử tư vấn" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 sm:text-lg">
          <Clock className="h-5 w-5 text-kredivo" aria-hidden="true" />
          <span>Lịch sử tư vấn</span>
          <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-700">
            {total}
          </span>
        </h2>

        <div className="flex items-center gap-2">
          <label htmlFor="historyLimit" className="text-xs text-slate-500">
            Hiển thị
          </label>
          <select
            id="historyLimit"
            value={limit}
            onChange={(e) => {
              const nextLimit = Number(e.target.value) === 20 ? 20 : 10;
              setLimit(nextLimit);
              setPage(1);
            }}
            className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-kredivo focus:outline-none"
          >
            <option value={10}>10 / trang</option>
            <option value={20}>20 / trang</option>
          </select>
        </div>
      </div>

      {/* Total Loan Volume Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-kredivo-border bg-kredivo-light/60 px-4 py-3">
        <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 sm:text-sm">
          <Wallet className="h-4 w-4 text-kredivo" aria-hidden="true" />
          <span>Tổng số tiền vay ({total} hồ sơ):</span>
        </span>
        <span className="text-base font-extrabold tabular-nums text-kredivo-dark sm:text-lg">
          {formatVND(totalLoanAmount)}
        </span>
      </div>

      {/* Search & Date Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm theo tên khách, sản phẩm, SĐT (hoặc 4 số cuối)..."
            aria-label="Tìm kiếm lịch sử tư vấn"
            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-kredivo focus:outline-none focus:ring-2 focus:ring-kredivo/20"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Status Filter Pills */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setStatusFilter('ALL');
              setPage(1);
            }}
            className={`min-h-[34px] rounded-full border px-3 text-xs font-bold transition-colors ${
              statusFilter === 'ALL'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
          >
            Tất cả
          </button>
          {CONSULTATION_STATUSES.map((st) => {
            const active = statusFilter === st;
            const activeStyle =
              st === 'APPROVED'
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : st === 'APPROVED_UNUSED'
                  ? 'border-sky-600 bg-sky-600 text-white'
                  : 'border-kredivo bg-kredivo text-white';
            return (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
                className={`min-h-[34px] rounded-full border px-3 text-xs font-bold transition-colors ${
                  active
                    ? activeStyle
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {CONSULTATION_STATUS_LABELS[st]}
              </button>
            );
          })}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <div>
            <label
              htmlFor="fromDate"
              className="mb-1 block text-xs font-medium text-slate-500"
            >
              Từ ngày
            </label>
            <input
              id="fromDate"
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-kredivo focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="toDate"
              className="mb-1 block text-xs font-medium text-slate-500"
            >
              Đến ngày
            </label>
            <input
              id="toDate"
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-kredivo focus:outline-none"
            />
          </div>

          <div className="col-span-2 flex items-end sm:col-span-1">
            <button
              type="button"
              disabled={!hasActiveFilters}
              onClick={handleResetFilters}
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Xóa bộ lọc
            </button>
          </div>
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="space-y-3" aria-busy="true" aria-label="Đang tải lịch sử">
          {[1, 2, 3].map((skeleton) => (
            <div
              key={skeleton}
              className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white p-4"
            >
              <div className="h-4 w-40 rounded bg-slate-200" />
              <div className="mt-3 h-3 w-32 rounded bg-slate-100" />
              <div className="mt-4 h-3 w-full rounded bg-slate-100" />
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-5 text-center"
        >
          <AlertCircle
            className="mx-auto h-6 w-6 text-red-500"
            aria-hidden="true"
          />
          <p className="mt-2 text-sm font-semibold text-red-900">{error}</p>
          <button
            type="button"
            onClick={() => void fetchHistory()}
            className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && items.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-700">
            {hasActiveFilters
              ? 'Không tìm thấy bản ghi tư vấn phù hợp.'
              : 'Chưa có lịch sử tư vấn nào được lưu.'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {hasActiveFilters
              ? 'Hãy thử thay đổi từ khóa tìm kiếm hoặc khoảng thời gian.'
              : 'Sau khi nhập thông tin và bấm LƯU CHỐT, phiếu tư vấn sẽ xuất hiện ngay tại đây.'}
          </p>
        </div>
      )}

      {/* History List */}
      {!loading && !error && items.length > 0 && (
        <>
          <div className="space-y-3">
            {items.map((item) => (
              <HistoryCard
                key={item.id}
                item={item}
                onStatusUpdated={handleStatusUpdated}
                onUnauthorized={onUnauthorized}
              />
            ))}
          </div>

          {/* Pagination */}
          <nav
            aria-label="Phân trang lịch sử tư vấn"
            className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 shadow-sm"
          >
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>Trước</span>
            </button>

            <span className="text-xs font-semibold tabular-nums text-slate-600 sm:text-sm">
              Trang {page} / {totalPages}
            </span>

            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span>Sau</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </nav>
        </>
      )}
    </section>
  );
}
