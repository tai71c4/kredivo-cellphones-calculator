'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Plus,
  RotateCcw,
  Save,
  Share2,
  Trash2,
} from 'lucide-react';
import { formatDateTimeVN } from '@/lib/formatCurrency';
import {
  buildScheduleFilename,
  renderSchedulePosterToCanvas,
} from '@/lib/renderSchedulePoster';
import {
  DAY_KEYS,
  DEFAULT_SHIFT_LEGEND,
  DEFAULT_WEEKLY_SCHEDULE,
  SHIFT_CODES,
  SHIFT_STYLE_META,
  createEmptyStaffRow,
  formatWeekRangeFromMonday,
  getMondayOfWeek,
  type DayKey,
  type ShiftCode,
  type WeeklyScheduleData,
} from '@/types/schedule';

interface ShiftScheduleManagerProps {
  onUnauthorized: () => void;
}

const LOCAL_STORAGE_KEY = 'kredivo_cps_weekly_schedule_v1';

export function ShiftScheduleManager({
  onUnauthorized,
}: ShiftScheduleManagerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [schedule, setSchedule] = useState<WeeklyScheduleData>(
    DEFAULT_WEEKLY_SCHEDULE
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [showLegendEditor, setShowLegendEditor] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Load saved schedule from server (with localStorage fallback)
  useEffect(() => {
    let cancelled = false;

    async function loadSchedule() {
      setLoading(true);
      try {
        const response = await fetch('/api/schedule', {
          method: 'GET',
          cache: 'no-store',
        });

        if (response.status === 401) {
          onUnauthorized();
          return;
        }

        if (response.ok) {
          const data = (await response.json()) as {
            schedule?: WeeklyScheduleData;
          };
          if (!cancelled && data.schedule) {
            setSchedule(data.schedule);
            try {
              window.localStorage.setItem(
                LOCAL_STORAGE_KEY,
                JSON.stringify(data.schedule)
              );
            } catch {
              // Ignore storage quota errors
            }
            return;
          }
        }
      } catch {
        // Fallback to localStorage draft if offline
      }

      if (!cancelled) {
        try {
          const cached = window.localStorage.getItem(LOCAL_STORAGE_KEY);
          if (cached) {
            const parsed = JSON.parse(cached) as WeeklyScheduleData;
            if (parsed && Array.isArray(parsed.rows) && parsed.rows.length > 0) {
              setSchedule(parsed);
            }
          }
        } catch {
          // Keep default schedule
        }
      }
    }

    void loadSchedule().finally(() => {
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [onUnauthorized]);

  // Persist local draft & live-render poster canvas whenever schedule changes
  useEffect(() => {
    if (canvasRef.current) {
      renderSchedulePosterToCanvas(canvasRef.current, schedule);
    }
    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(schedule));
    } catch {
      // Ignore storage quota errors
    }
  }, [schedule]);

  const updateDateRange = useCallback((value: string) => {
    setSchedule((prev) => ({ ...prev, dateRangeText: value }));
    setStatusMessage(null);
  }, []);

  const updateStoreName = useCallback((value: string) => {
    setSchedule((prev) => ({ ...prev, storeName: value }));
    setStatusMessage(null);
  }, []);

  const applyQuickWeek = useCallback((offsetWeeks: 0 | 1) => {
    const monday = getMondayOfWeek(offsetWeeks);
    setSchedule((prev) => ({
      ...prev,
      dateRangeText: formatWeekRangeFromMonday(monday),
    }));
    setStatusMessage(null);
  }, []);

  const updateStaffName = useCallback((rowId: string, name: string) => {
    setSchedule((prev) => ({
      ...prev,
      rows: prev.rows.map((row) => (row.id === rowId ? { ...row, name } : row)),
    }));
    setStatusMessage(null);
  }, []);

  const updateShift = useCallback(
    (rowId: string, day: DayKey, shift: ShiftCode) => {
      setSchedule((prev) => ({
        ...prev,
        rows: prev.rows.map((row) =>
          row.id === rowId
            ? { ...row, shifts: { ...row.shifts, [day]: shift } }
            : row
        ),
      }));
      setStatusMessage(null);
    },
    []
  );

  const handleAddStaff = useCallback(() => {
    setSchedule((prev) => {
      if (prev.rows.length >= 15) return prev;
      return {
        ...prev,
        rows: [...prev.rows, createEmptyStaffRow(prev.rows.length + 1)],
      };
    });
    setStatusMessage(null);
  }, []);

  const handleRemoveStaff = useCallback((rowId: string) => {
    setSchedule((prev) => {
      if (prev.rows.length <= 1) return prev;
      return {
        ...prev,
        rows: prev.rows.filter((row) => row.id !== rowId),
      };
    });
    setStatusMessage(null);
  }, []);

  const updateLegend = useCallback((code: ShiftCode, text: string) => {
    setSchedule((prev) => ({
      ...prev,
      legend: {
        ...prev.legend,
        [code]: text,
      },
    }));
    setStatusMessage(null);
  }, []);

  const handleResetSample = useCallback(() => {
    setSchedule({
      ...DEFAULT_WEEKLY_SCHEDULE,
      legend: { ...DEFAULT_SHIFT_LEGEND },
      rows: DEFAULT_WEEKLY_SCHEDULE.rows.map((r) => ({
        ...r,
        shifts: { ...r.shifts },
      })),
    });
    setStatusMessage({
      type: 'success',
      text: 'Đã khôi phục về mẫu lịch mặc định.',
    });
  }, []);

  async function handleSaveToServer() {
    setSaving(true);
    setStatusMessage(null);
    try {
      const response = await fetch('/api/schedule', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateRangeText: schedule.dateRangeText,
          storeName: schedule.storeName,
          rows: schedule.rows,
          legend: schedule.legend,
        }),
      });

      if (response.status === 401) {
        onUnauthorized();
        return;
      }

      const data = (await response.json().catch(() => ({}))) as {
        schedule?: WeeklyScheduleData;
        error?: string;
      };

      if (!response.ok || !data.schedule) {
        setStatusMessage({
          type: 'error',
          text: data.error ?? 'Không thể lưu lịch làm việc. Vui lòng kiểm tra lại.',
        });
        return;
      }

      setSchedule(data.schedule);
      setStatusMessage({
        type: 'success',
        text: 'Đã lưu lịch làm việc chung thành công! Mọi nhân viên mở app đều sẽ thấy lịch mới này.',
      });
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Mất kết nối mạng khi lưu lịch. Bạn vẫn có thể xuất ảnh tải về máy bình thường.',
      });
    } finally {
      setSaving(false);
    }
  }

  function exportCanvasBlob(): Promise<Blob | null> {
    return new Promise((resolve) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        resolve(null);
        return;
      }
      renderSchedulePosterToCanvas(canvas, schedule);
      canvas.toBlob((blob) => resolve(blob), 'image/png', 1);
    });
  }

  async function handleDownloadImage() {
    setExporting(true);
    setStatusMessage(null);
    try {
      const blob = await exportCanvasBlob();
      const filename = buildScheduleFilename(schedule.dateRangeText);

      if (blob) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      } else if (canvasRef.current) {
        const dataUrl = canvasRef.current.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
      }

      setStatusMessage({
        type: 'success',
        text: `Đã xuất ảnh "${filename}" và tải về máy thành công!`,
      });
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Không thể xuất ảnh lúc này. Vui lòng thử lại.',
      });
    } finally {
      setExporting(false);
    }
  }

  async function handleShareImage() {
    setExporting(true);
    setStatusMessage(null);
    try {
      const blob = await exportCanvasBlob();
      if (!blob) {
        await handleDownloadImage();
        return;
      }
      const filename = buildScheduleFilename(schedule.dateRangeText);
      const file = new File([blob], filename, { type: 'image/png' });

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          title: `Lịch ca làm việc Kredivo x CellphoneS (${schedule.dateRangeText})`,
          files: [file],
        });
      } else {
        await handleDownloadImage();
      }
    } catch (err) {
      // Ignore user-cancelled share dialog
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      await handleDownloadImage();
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Editor Card */}
      <section
        aria-label="Chỉnh sửa lịch ca làm việc"
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 sm:text-lg">
              <CalendarDays className="h-5 w-5 text-kredivo" aria-hidden="true" />
              <span>Đăng ký lịch ca làm việc trong tuần</span>
            </h2>
            {schedule.updatedAt && (
              <p className="mt-0.5 text-xs text-slate-500">
                Cập nhật gần nhất: {formatDateTimeVN(schedule.updatedAt)}
                {schedule.updatedBy ? ` bởi ${schedule.updatedBy}` : ''}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleResetSample}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Mẫu gốc</span>
          </button>
        </div>

        {/* Date Range & Store Inputs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="scheduleDateRange"
                className="text-sm font-medium text-slate-700"
              >
                Thời gian áp dụng
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => applyQuickWeek(0)}
                  className="rounded-md bg-kredivo-light px-2 py-0.5 text-[11px] font-semibold text-kredivo-dark hover:bg-red-100"
                >
                  Tuần này
                </button>
                <button
                  type="button"
                  onClick={() => applyQuickWeek(1)}
                  className="rounded-md bg-kredivo-light px-2 py-0.5 text-[11px] font-semibold text-kredivo-dark hover:bg-red-100"
                >
                  Tuần sau
                </button>
              </div>
            </div>
            <input
              id="scheduleDateRange"
              type="text"
              maxLength={80}
              value={schedule.dateRangeText}
              onChange={(e) => updateDateRange(e.target.value)}
              placeholder="Ví dụ: Từ ngày 21 - 27/12"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-kredivo focus:outline-none focus:ring-2 focus:ring-kredivo/20"
            />
          </div>

          <div>
            <label
              htmlFor="scheduleStoreName"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Cửa hàng / Chi nhánh
            </label>
            <div className="relative">
              <MapPin
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="scheduleStoreName"
                type="text"
                maxLength={100}
                value={schedule.storeName}
                onChange={(e) => updateStoreName(e.target.value)}
                placeholder="Ví dụ: CPS 141 NVC Cần Thơ"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-kredivo focus:outline-none focus:ring-2 focus:ring-kredivo/20"
              />
            </div>
          </div>
        </div>

        {/* Editable Shift Matrix */}
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-800">
              Chọn ca theo ngày (S1 / S2 / S3 / OFF)
            </span>
            <button
              type="button"
              onClick={handleAddStaff}
              disabled={schedule.rows.length >= 15}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-kredivo-border bg-kredivo-light px-3 text-xs font-bold text-kredivo-dark hover:bg-red-100 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thêm nhân viên</span>
            </button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-8 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Đang tải lịch làm việc...</span>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[640px] border-collapse text-sm">
                <thead>
                  <tr className="bg-gradient-to-b from-[#1B95FC] to-[#0C6FE1] text-white">
                    <th className="w-32 px-2.5 py-2.5 text-left text-xs font-bold">
                      Nhân viên
                    </th>
                    {DAY_KEYS.map((day) => (
                      <th
                        key={day}
                        className="px-1.5 py-2.5 text-center text-xs font-extrabold"
                      >
                        {day}
                      </th>
                    ))}
                    <th className="w-10 px-1 py-2.5 text-center text-xs font-bold">
                      <span className="sr-only">Xóa</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {schedule.rows.map((row, idx) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="p-2">
                        <input
                          type="text"
                          maxLength={40}
                          value={row.name}
                          onChange={(e) => updateStaffName(row.id, e.target.value)}
                          aria-label={`Tên nhân viên dòng ${idx + 1}`}
                          placeholder={`NV ${idx + 1}`}
                          className="min-h-[38px] w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-sm font-bold text-slate-900 focus:border-kredivo focus:bg-white focus:outline-none"
                        />
                      </td>
                      {DAY_KEYS.map((day) => {
                        const shift = row.shifts[day];
                        const meta = SHIFT_STYLE_META[shift];
                        return (
                          <td key={day} className="p-1.5 text-center">
                            <select
                              value={shift}
                              onChange={(e) =>
                                updateShift(
                                  row.id,
                                  day,
                                  e.target.value as ShiftCode
                                )
                              }
                              aria-label={`Ca ngày ${day} của ${row.name || `NV ${idx + 1}`}`}
                              className={`min-h-[38px] w-full cursor-pointer rounded-full border-b-2 px-1.5 text-center text-xs font-extrabold focus:outline-none focus:ring-2 focus:ring-kredivo/30 ${meta.pillClass}`}
                            >
                              {SHIFT_CODES.map((code) => (
                                <option
                                  key={code}
                                  value={code}
                                  className="bg-white font-bold text-slate-900"
                                >
                                  {code}
                                </option>
                              ))}
                            </select>
                          </td>
                        );
                      })}
                      <td className="p-1.5 text-center">
                        <button
                          type="button"
                          disabled={schedule.rows.length <= 1}
                          onClick={() => handleRemoveStaff(row.id)}
                          aria-label={`Xóa nhân viên ${row.name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Legend quick pills summary */}
          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <button
              type="button"
              onClick={() => setShowLegendEditor((prev) => !prev)}
              className="flex w-full items-center justify-between text-left text-xs font-bold text-slate-700"
            >
              <span>Chú thích ca (S1, S2, S3, OFF)</span>
              <span className="inline-flex items-center gap-1 text-kredivo-dark">
                <span>{showLegendEditor ? 'Thu gọn' : 'Chỉnh sửa giờ ca'}</span>
                {showLegendEditor ? (
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                )}
              </span>
            </button>

            {showLegendEditor ? (
              <div className="mt-3 space-y-2">
                {SHIFT_CODES.map((code) => (
                  <div key={code} className="flex items-center gap-2">
                    <span
                      className={`inline-flex w-14 shrink-0 items-center justify-center rounded-full border-b-2 py-1 text-xs font-extrabold ${SHIFT_STYLE_META[code].pillClass}`}
                    >
                      {code}
                    </span>
                    <input
                      type="text"
                      maxLength={120}
                      value={schedule.legend[code]}
                      onChange={(e) => updateLegend(code, e.target.value)}
                      className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 focus:border-kredivo focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-2 grid grid-cols-1 gap-1.5 text-xs text-slate-600 sm:grid-cols-2">
                {SHIFT_CODES.map((code) => (
                  <div key={code} className="flex items-center gap-2">
                    <span
                      className={`inline-flex w-11 shrink-0 items-center justify-center rounded-full border-b py-0.5 text-[11px] font-extrabold ${SHIFT_STYLE_META[code].pillClass}`}
                    >
                      {code}
                    </span>
                    <span className="truncate">{schedule.legend[code]}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Status banner */}
        {statusMessage && (
          <div
            role={statusMessage.type === 'error' ? 'alert' : 'status'}
            className={`mt-4 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              statusMessage.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {statusMessage.type === 'success' && (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* Primary Action Buttons */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => void handleSaveToServer()}
            disabled={saving}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4 text-kredivo" aria-hidden="true" />
            )}
            <span>{saving ? 'Đang lưu...' : 'Lưu lịch chung'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleDownloadImage()}
            disabled={exporting}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-kredivo px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-kredivo-dark disabled:opacity-60 sm:col-span-2"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Xuất &amp; Tải ảnh lịch (.PNG)</span>
          </button>
        </div>
      </section>

      {/* Live Poster Image Preview */}
      <section
        aria-label="Xem trước ảnh lịch làm việc"
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 sm:text-base">
            <ImageIcon className="h-4 w-4 text-kredivo" aria-hidden="true" />
            <span>Xem trước mẫu ảnh xuất ra</span>
          </h3>

          <button
            type="button"
            onClick={() => void handleShareImage()}
            disabled={exporting}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-kredivo-border bg-kredivo-light px-3 text-xs font-bold text-kredivo-dark hover:bg-red-100 disabled:opacity-60"
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Chia sẻ / Tải ảnh</span>
          </button>
        </div>

        <div className="overflow-hidden rounded-xl border border-sky-200 bg-sky-50 shadow-inner">
          <canvas
            ref={canvasRef}
            className="block h-auto w-full"
            aria-label="Ảnh xem trước lịch ca làm việc trong tuần Kredivo x CellphoneS"
          />
        </div>
        <p className="mt-2 text-center text-xs text-slate-500">
          Ảnh xuất ra có độ phân giải sắc nét (1600px), sẵn sàng gửi trực tiếp lên nhóm Zalo / Messenger.
        </p>
      </section>
    </div>
  );
}
