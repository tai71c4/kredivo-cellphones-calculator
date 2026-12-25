'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Calculator, CalendarDays, Loader2, LogOut, UserCheck } from 'lucide-react';
import {
  ConsultationForm,
  type ConsultationFormState,
} from '@/components/ConsultationForm';
import { ConsultationHistory } from '@/components/ConsultationHistory';
import { InstallmentResults } from '@/components/InstallmentResults';
import { isValidProductPrice } from '@/lib/calculations';
import { isApprovedStatus } from '@/lib/pricingConfig';
import {
  isValidApprovedLimit,
  isValidBirthYear,
  isValidGmail,
  isValidPhone,
  normalizePhone,
} from '@/lib/validations';
import type { ConsultationDTO, InstallmentTerm } from '@/types/consultation';

const ShiftScheduleManager = dynamic(
  () =>
    import('@/components/ShiftScheduleManager').then(
      (mod) => mod.ShiftScheduleManager
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-12 text-sm text-slate-500 shadow-sm">
        <Loader2 className="h-4 w-4 animate-spin text-kredivo" aria-hidden="true" />
        <span>Đang mở bảng đăng ký lịch làm việc...</span>
      </div>
    ),
  }
);

interface CalculatorWorkspaceProps {
  staffId: string;
}

function generateClientRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

const INITIAL_FORM: ConsultationFormState = {
  customerName: '',
  customerPhone: '',
  customerEmail: '',
  birthYearText: '',
  birthYearValue: null,
  productName: '',
  priceText: '',
  priceValue: null,
  customerType: 'REGULAR',
  status: 'APPROVED',
  approvedLimitText: '',
  approvedLimitValue: null,
  hasInsurance: true,
  consentGiven: true,
};

export function CalculatorWorkspace({ staffId }: CalculatorWorkspaceProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'calculator' | 'schedule'>('calculator');

  const [form, setForm] = useState<ConsultationFormState>(INITIAL_FORM);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [serverFieldErrors, setServerFieldErrors] = useState<
    Record<string, string>
  >({});

  const [savingTerm, setSavingTerm] = useState<InstallmentTerm | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<{
    item: ConsultationDTO;
    deduplicated: boolean;
  } | null>(null);
  const [saveError, setSaveError] = useState<{
    term: InstallmentTerm;
    message: string;
    canRetry: boolean;
  } | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [historyRefreshSignal, setHistoryRefreshSignal] = useState(0);

  // Holds the failed request ID so clicking "Thử lại" reuses the exact same clientRequestId
  const pendingRetryRef = useRef<{
    term: InstallmentTerm;
    clientRequestId: string;
  } | null>(null);

  const handleFormChange = useCallback((next: ConsultationFormState) => {
    setForm(next);
    setServerFieldErrors({});
    setSaveError(null);
    pendingRetryRef.current = null;
  }, []);

  const handleBlurField = useCallback((field: string) => {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  }, []);

  const handleUnauthorized = useCallback(() => {
    router.replace('/login');
    router.refresh();
  }, [router]);

  const missingFields = useMemo(() => {
    const missing: string[] = [];
    if (form.customerName.trim().length < 2) {
      missing.push('Tên khách hàng');
    }
    if (!isValidPhone(form.customerPhone)) {
      missing.push('Số điện thoại hợp lệ');
    }
    if (
      form.customerType === 'STUDENT' &&
      form.customerEmail.trim().length > 0 &&
      !isValidGmail(form.customerEmail)
    ) {
      missing.push('Gmail HSSV hợp lệ (@gmail.com)');
    }
    if (
      form.birthYearText.trim().length > 0 &&
      !isValidBirthYear(form.birthYearValue)
    ) {
      missing.push('Năm sinh hợp lệ (4 chữ số)');
    }
    if (
      isApprovedStatus(form.status) &&
      form.approvedLimitText.trim().length > 0 &&
      !isValidApprovedLimit(form.approvedLimitValue)
    ) {
      missing.push('Hạn mức duyệt hợp lệ');
    }
    if (form.productName.trim().length < 2) {
      missing.push('Tên sản phẩm');
    }
    if (!isValidProductPrice(form.priceValue)) {
      missing.push('Giá sản phẩm hợp lệ');
    }
    if (!form.consentGiven) {
      missing.push('Xác nhận khách đồng ý lưu thông tin');
    }
    return missing;
  }, [form]);

  const submitConsultation = useCallback(
    async (term: InstallmentTerm, existingRequestId?: string) => {
      if (savingTerm !== null || form.priceValue === null) return;

      const clientRequestId = existingRequestId ?? generateClientRequestId();
      setSavingTerm(term);
      setSaveError(null);
      setSaveSuccess(null);
      setServerFieldErrors({});

      const payload: Record<string, unknown> = {
        customerName: form.customerName.trim(),
        customerPhone: normalizePhone(form.customerPhone),
        productName: form.productName.trim(),
        price: form.priceValue,
        customerType: form.customerType,
        status: form.status,
        hasInsurance: form.hasInsurance,
        selectedTerm: term,
        consentGiven: form.consentGiven,
        clientRequestId,
      };

      // Strictly only send Gmail when customerType === 'STUDENT' and provided
      if (form.customerType === 'STUDENT' && form.customerEmail.trim().length > 0) {
        payload.customerEmail = form.customerEmail.trim().toLowerCase();
      }
      if (form.birthYearValue !== null && isValidBirthYear(form.birthYearValue)) {
        payload.birthYear = form.birthYearValue;
      }
      if (
        isApprovedStatus(form.status) &&
        form.approvedLimitValue !== null &&
        isValidApprovedLimit(form.approvedLimitValue)
      ) {
        payload.approvedLimit = form.approvedLimitValue;
      }

      try {
        const response = await fetch('/api/consultations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        if (response.status === 401) {
          handleUnauthorized();
          return;
        }

        const data = (await response.json().catch(() => ({}))) as {
          item?: ConsultationDTO;
          deduplicated?: boolean;
          error?: string;
          fieldErrors?: Record<string, string>;
        };

        if (!response.ok || !data.item) {
          if (data.fieldErrors) {
            setServerFieldErrors(data.fieldErrors);
          }
          const isRetryable = response.status >= 500;
          if (isRetryable) {
            pendingRetryRef.current = { term, clientRequestId };
          } else {
            pendingRetryRef.current = null;
          }
          setSaveError({
            term,
            message:
              data.error ?? 'Không thể lưu phiếu tư vấn. Vui lòng kiểm tra lại.',
            canRetry: isRetryable,
          });
          return;
        }

        pendingRetryRef.current = null;
        setSaveSuccess({
          item: data.item,
          deduplicated: Boolean(data.deduplicated),
        });
        setHistoryRefreshSignal((prev) => prev + 1);
      } catch {
        pendingRetryRef.current = { term, clientRequestId };
        setSaveError({
          term,
          message:
            'Mất kết nối mạng khi lưu. Bấm "Thử lại" để gửi lại an toàn (không bị lưu trùng).',
          canRetry: true,
        });
      } finally {
        setSavingTerm(null);
      }
    },
    [form, savingTerm, handleUnauthorized]
  );

  const handleSaveTerm = useCallback(
    (term: InstallmentTerm) => {
      void submitConsultation(term);
    },
    [submitConsultation]
  );

  const handleRetrySave = useCallback(() => {
    const pending = pendingRetryRef.current;
    if (!pending) return;
    void submitConsultation(pending.term, pending.clientRequestId);
  }, [submitConsultation]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.replace('/login');
      router.refresh();
    }
  }

  return (
    <div className="min-h-screen bg-[#fbf7f7] pb-12">
      {/* Top Sticky App Bar */}
      <header className="sticky top-0 z-20 border-b border-kredivo-dark bg-kredivo text-white shadow-sm">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full bg-white p-0.5 shadow-sm ring-2 ring-white/30">
              <Image
                src="/logo.jpg"
                alt="Logo Kredivo × CellphoneS"
                width={44}
                height={44}
                sizes="44px"
                priority
                className="h-full w-full rounded-full object-cover"
              />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                Kredivo × CellphoneS
              </h1>
              <p className="text-[11px] font-medium text-red-100">
                Tính trả góp &amp; quản lý tư vấn
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-2.5 py-1 text-xs font-semibold text-white">
              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{staffId}</span>
            </span>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              aria-label="Đăng xuất"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/20 disabled:opacity-60"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-3xl space-y-5 px-4 pt-4">
        {/* Top Feature Tabs */}
        <nav
          aria-label="Chức năng chính"
          className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm"
        >
          <button
            type="button"
            onClick={() => setActiveTab('calculator')}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold transition-colors ${
              activeTab === 'calculator'
                ? 'bg-kredivo text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Calculator className="h-4 w-4" aria-hidden="true" />
            <span>Tính trả góp</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('schedule')}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold transition-colors ${
              activeTab === 'schedule'
                ? 'bg-kredivo text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            <span>Đăng ký lịch làm</span>
          </button>
        </nav>

        {activeTab === 'calculator' ? (
          <>
            <ConsultationForm
              value={form}
              onChange={handleFormChange}
              touched={touched}
              onBlurField={handleBlurField}
              serverFieldErrors={serverFieldErrors}
            />

            <InstallmentResults
              price={form.priceValue}
              customerType={form.customerType}
              hasInsurance={form.hasInsurance}
              missingFields={missingFields}
              savingTerm={savingTerm}
              saveSuccess={saveSuccess}
              saveError={saveError}
              onSaveTerm={handleSaveTerm}
              onRetrySave={handleRetrySave}
            />

            <hr className="border-slate-200" />

            <ConsultationHistory
              refreshSignal={historyRefreshSignal}
              onUnauthorized={handleUnauthorized}
            />
          </>
        ) : (
          <ShiftScheduleManager onUnauthorized={handleUnauthorized} />
        )}
      </main>
    </div>
  );
}
