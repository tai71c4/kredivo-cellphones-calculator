import { NextResponse } from 'next/server';
import { getAuthenticatedStaff } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import {
  WeeklySchedule,
  toWeeklyScheduleDTO,
  type WeeklyScheduleRecordLike,
} from '@/models/WeeklySchedule';
import {
  DAY_KEYS,
  DEFAULT_SHIFT_LEGEND,
  DEFAULT_WEEKLY_SCHEDULE,
  SHIFT_CODES,
  type DayKey,
  type ShiftCode,
  type ShiftLegendMap,
  type StaffScheduleRow,
} from '@/types/schedule';

const SCHEDULE_KEY = 'default';
const MAX_STAFF_ROWS = 15;

export const preferredRegion = 'sin1';

function isShiftCode(value: unknown): value is ShiftCode {
  return (
    typeof value === 'string' &&
    (SHIFT_CODES as readonly string[]).includes(value)
  );
}

function validateSchedulePayload(raw: unknown):
  | {
      valid: true;
      data: {
        dateRangeText: string;
        storeName: string;
        rows: StaffScheduleRow[];
        legend: ShiftLegendMap;
      };
    }
  | { valid: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Dữ liệu lịch làm việc không hợp lệ.' };
  }

  const obj = raw as Record<string, unknown>;
  const dateRangeText =
    typeof obj.dateRangeText === 'string' ? obj.dateRangeText.trim() : '';
  if (!dateRangeText || dateRangeText.length > 80) {
    return {
      valid: false,
      error: 'Thời gian áp dụng không được để trống (tối đa 80 ký tự).',
    };
  }

  const storeName =
    typeof obj.storeName === 'string' ? obj.storeName.trim().slice(0, 100) : '';

  if (!Array.isArray(obj.rows) || obj.rows.length < 1 || obj.rows.length > MAX_STAFF_ROWS) {
    return {
      valid: false,
      error: `Danh sách nhân viên phải có từ 1 đến ${MAX_STAFF_ROWS} người.`,
    };
  }

  const rows: StaffScheduleRow[] = [];
  for (let i = 0; i < obj.rows.length; i += 1) {
    const rawRow = obj.rows[i];
    if (!rawRow || typeof rawRow !== 'object' || Array.isArray(rawRow)) {
      return { valid: false, error: `Dòng nhân viên thứ ${i + 1} không hợp lệ.` };
    }
    const r = rawRow as Record<string, unknown>;
    const name = typeof r.name === 'string' ? r.name.trim() : '';
    if (!name || name.length > 40) {
      return {
        valid: false,
        error: `Tên nhân viên dòng ${i + 1} không được để trống (tối đa 40 ký tự).`,
      };
    }
    const id =
      typeof r.id === 'string' && r.id.trim().length > 0
        ? r.id.trim().slice(0, 64)
        : `staff-${i + 1}`;

    if (!r.shifts || typeof r.shifts !== 'object' || Array.isArray(r.shifts)) {
      return { valid: false, error: `Ca làm việc của "${name}" không hợp lệ.` };
    }
    const rawShifts = r.shifts as Record<string, unknown>;
    const shifts = {} as Record<DayKey, ShiftCode>;
    for (const day of DAY_KEYS) {
      const val = rawShifts[day];
      if (!isShiftCode(val)) {
        return {
          valid: false,
          error: `Ca làm việc ngày ${day} của "${name}" chỉ nhận S1, S2, S3 hoặc OFF.`,
        };
      }
      shifts[day] = val;
    }

    rows.push({ id, name, shifts });
  }

  const rawLegend =
    obj.legend && typeof obj.legend === 'object' && !Array.isArray(obj.legend)
      ? (obj.legend as Record<string, unknown>)
      : {};

  const legend: ShiftLegendMap = {
    S1:
      typeof rawLegend.S1 === 'string' && rawLegend.S1.trim()
        ? rawLegend.S1.trim().slice(0, 120)
        : DEFAULT_SHIFT_LEGEND.S1,
    S2:
      typeof rawLegend.S2 === 'string' && rawLegend.S2.trim()
        ? rawLegend.S2.trim().slice(0, 120)
        : DEFAULT_SHIFT_LEGEND.S2,
    S3:
      typeof rawLegend.S3 === 'string' && rawLegend.S3.trim()
        ? rawLegend.S3.trim().slice(0, 120)
        : DEFAULT_SHIFT_LEGEND.S3,
    OFF:
      typeof rawLegend.OFF === 'string' && rawLegend.OFF.trim()
        ? rawLegend.OFF.trim().slice(0, 120)
        : DEFAULT_SHIFT_LEGEND.OFF,
  };

  return {
    valid: true,
    data: { dateRangeText, storeName, rows, legend },
  };
}

export async function GET(request: Request) {
  const session = await getAuthenticatedStaff(request);
  if (!session) {
    return NextResponse.json(
      { error: 'Chưa đăng nhập hoặc phiên làm việc đã hết hạn.' },
      { status: 401 }
    );
  }

  try {
    await connectDB();
    const doc = await WeeklySchedule.findOne({ key: SCHEDULE_KEY }).lean<
      WeeklyScheduleRecordLike | null
    >();

    if (!doc) {
      return NextResponse.json(
        { schedule: DEFAULT_WEEKLY_SCHEDULE, isDefault: true },
        { status: 200 }
      );
    }

    return NextResponse.json(
      { schedule: toWeeklyScheduleDTO(doc), isDefault: false },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Không thể tải lịch làm việc lúc này.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const session = await getAuthenticatedStaff(request);
  if (!session) {
    return NextResponse.json(
      { error: 'Chưa đăng nhập hoặc phiên làm việc đã hết hạn.' },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Dữ liệu gửi lên không đúng định dạng JSON.' },
      { status: 400 }
    );
  }

  const validation = validateSchedulePayload(body);
  if (!validation.valid) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  try {
    await connectDB();
    const now = new Date();
    const updated = await WeeklySchedule.findOneAndUpdate(
      { key: SCHEDULE_KEY },
      {
        $set: {
          key: SCHEDULE_KEY,
          dateRangeText: validation.data.dateRangeText,
          storeName: validation.data.storeName,
          rows: validation.data.rows,
          legend: validation.data.legend,
          updatedBy: session.staffId,
          updatedAt: now,
        },
      },
      { upsert: true, new: true, runValidators: true }
    ).lean<WeeklyScheduleRecordLike | null>();

    if (!updated) {
      return NextResponse.json(
        { error: 'Không thể lưu lịch làm việc lúc này.' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { schedule: toWeeklyScheduleDTO(updated) },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Không thể lưu lịch làm việc lúc này. Vui lòng thử lại.' },
      { status: 500 }
    );
  }
}
