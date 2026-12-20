export type ShiftCode = 'S1' | 'S2' | 'S3' | 'OFF';

export type DayKey = 'T2' | 'T3' | 'T4' | 'T5' | 'T6' | 'T7' | 'CN';

export const DAY_KEYS: readonly DayKey[] = [
  'T2',
  'T3',
  'T4',
  'T5',
  'T6',
  'T7',
  'CN',
] as const;

export const SHIFT_CODES: readonly ShiftCode[] = [
  'S1',
  'S2',
  'S3',
  'OFF',
] as const;

export interface StaffScheduleRow {
  id: string;
  name: string;
  shifts: Record<DayKey, ShiftCode>;
}

export interface ShiftLegendMap {
  S1: string;
  S2: string;
  S3: string;
  OFF: string;
}

export interface WeeklyScheduleData {
  dateRangeText: string;
  storeName: string;
  rows: StaffScheduleRow[];
  legend: ShiftLegendMap;
  updatedAt?: string;
  updatedBy?: string;
}

export const DEFAULT_SHIFT_LEGEND: ShiftLegendMap = {
  S1: 'Ca sáng (09:00 - 18:00, nghỉ 1 tiếng)',
  S2: 'Ca chiều (12:00 - 21:00, nghỉ 1 tiếng)',
  S3: 'Ca gãy (09:00 - 13:00 và 17:00 - 21:00)',
  OFF: 'Nghỉ',
};

export const SHIFT_STYLE_META: Record<
  ShiftCode,
  {
    bg: string;
    shadow: string;
    text: string;
    pillClass: string;
  }
> = {
  S1: {
    bg: '#BCE7FF',
    shadow: '#8CCEF4',
    text: '#0F172A',
    pillClass: 'bg-[#BCE7FF] text-slate-900 border-[#8CCEF4]',
  },
  S2: {
    bg: '#FFE680',
    shadow: '#F2C547',
    text: '#0F172A',
    pillClass: 'bg-[#FFE680] text-slate-900 border-[#F2C547]',
  },
  S3: {
    bg: '#D7BAFF',
    shadow: '#B58DF4',
    text: '#0F172A',
    pillClass: 'bg-[#D7BAFF] text-slate-900 border-[#B58DF4]',
  },
  OFF: {
    bg: '#E3E5E9',
    shadow: '#C4C8CF',
    text: '#0F172A',
    pillClass: 'bg-[#E3E5E9] text-slate-800 border-[#C4C8CF]',
  },
};

export const DEFAULT_WEEKLY_SCHEDULE: WeeklyScheduleData = {
  dateRangeText: 'Từ ngày 21 - 27/12',
  storeName: 'CPS 141 NVC Cần Thơ',
  rows: [
    {
      id: 'staff-1',
      name: 'Tuyên',
      shifts: {
        T2: 'S1',
        T3: 'OFF',
        T4: 'S2',
        T5: 'S1',
        T6: 'S1',
        T7: 'S2',
        CN: 'S3',
      },
    },
    {
      id: 'staff-2',
      name: 'Tài',
      shifts: {
        T2: 'S2',
        T3: 'S2',
        T4: 'OFF',
        T5: 'S2',
        T6: 'S2',
        T7: 'S3',
        CN: 'S2',
      },
    },
  ],
  legend: { ...DEFAULT_SHIFT_LEGEND },
};

export function createEmptyStaffRow(index: number): StaffScheduleRow {
  return {
    id: `staff-${Date.now()}-${index}`,
    name: `Nhân viên ${index}`,
    shifts: {
      T2: 'S1',
      T3: 'S1',
      T4: 'S1',
      T5: 'S1',
      T6: 'S1',
      T7: 'S2',
      CN: 'OFF',
    },
  };
}

/**
 * Formats a Monday-to-Sunday date range string like "Từ ngày 21 - 27/12"
 * or "Từ ngày 28/12 - 03/01" when spanning across two months.
 */
export function formatWeekRangeFromMonday(monday: Date): string {
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  const d1 = String(monday.getDate()).padStart(2, '0');
  const m1 = String(monday.getMonth() + 1).padStart(2, '0');
  const d2 = String(sunday.getDate()).padStart(2, '0');
  const m2 = String(sunday.getMonth() + 1).padStart(2, '0');

  if (m1 === m2) {
    return `Từ ngày ${d1} - ${d2}/${m2}`;
  }
  return `Từ ngày ${d1}/${m1} - ${d2}/${m2}`;
}

/**
 * Returns the Monday of the current week (offsetWeeks = 0) or next week (offsetWeeks = 1).
 */
export function getMondayOfWeek(offsetWeeks = 0, referenceDate = new Date()): Date {
  const date = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const day = date.getDay(); // 0 = Sun, 1 = Mon, ...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diffToMonday + offsetWeeks * 7);
  return date;
}
