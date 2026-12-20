import mongoose, { Schema, type Document, type Model } from 'mongoose';
import {
  DEFAULT_SHIFT_LEGEND,
  SHIFT_CODES,
  type ShiftCode,
  type ShiftLegendMap,
  type StaffScheduleRow,
  type WeeklyScheduleData,
} from '@/types/schedule';

export interface IWeeklySchedule {
  key: string;
  dateRangeText: string;
  storeName: string;
  rows: StaffScheduleRow[];
  legend: ShiftLegendMap;
  updatedBy: string;
  updatedAt: Date;
}

export interface WeeklyScheduleDocument extends IWeeklySchedule, Document {}

const ShiftsSchema = new Schema(
  {
    T2: { type: String, enum: SHIFT_CODES, required: true, default: 'OFF' },
    T3: { type: String, enum: SHIFT_CODES, required: true, default: 'OFF' },
    T4: { type: String, enum: SHIFT_CODES, required: true, default: 'OFF' },
    T5: { type: String, enum: SHIFT_CODES, required: true, default: 'OFF' },
    T6: { type: String, enum: SHIFT_CODES, required: true, default: 'OFF' },
    T7: { type: String, enum: SHIFT_CODES, required: true, default: 'OFF' },
    CN: { type: String, enum: SHIFT_CODES, required: true, default: 'OFF' },
  },
  { _id: false }
);

const StaffRowSchema = new Schema(
  {
    id: { type: String, required: true, trim: true, maxlength: 64 },
    name: { type: String, required: true, trim: true, maxlength: 40 },
    shifts: { type: ShiftsSchema, required: true },
  },
  { _id: false }
);

const LegendSchema = new Schema(
  {
    S1: { type: String, trim: true, maxlength: 120, default: DEFAULT_SHIFT_LEGEND.S1 },
    S2: { type: String, trim: true, maxlength: 120, default: DEFAULT_SHIFT_LEGEND.S2 },
    S3: { type: String, trim: true, maxlength: 120, default: DEFAULT_SHIFT_LEGEND.S3 },
    OFF: { type: String, trim: true, maxlength: 120, default: DEFAULT_SHIFT_LEGEND.OFF },
  },
  { _id: false }
);

const WeeklyScheduleSchema = new Schema<WeeklyScheduleDocument>(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    dateRangeText: { type: String, required: true, trim: true, maxlength: 80 },
    storeName: { type: String, trim: true, maxlength: 100, default: '' },
    rows: { type: [StaffRowSchema], required: true },
    legend: { type: LegendSchema, required: true },
    updatedBy: { type: String, required: true, trim: true },
    updatedAt: { type: Date, default: Date.now, required: true },
  },
  { versionKey: false }
);

export const WeeklySchedule: Model<WeeklyScheduleDocument> =
  (mongoose.models.WeeklySchedule as Model<WeeklyScheduleDocument> | undefined) ??
  mongoose.model<WeeklyScheduleDocument>('WeeklySchedule', WeeklyScheduleSchema);

export interface WeeklyScheduleRecordLike {
  dateRangeText: string;
  storeName?: string;
  rows: Array<{
    id: string;
    name: string;
    shifts: Record<'T2' | 'T3' | 'T4' | 'T5' | 'T6' | 'T7' | 'CN', ShiftCode>;
  }>;
  legend?: Partial<ShiftLegendMap>;
  updatedBy?: string;
  updatedAt?: Date | string;
}

export function toWeeklyScheduleDTO(
  doc: WeeklyScheduleRecordLike
): WeeklyScheduleData {
  return {
    dateRangeText: doc.dateRangeText,
    storeName: doc.storeName ?? '',
    rows: doc.rows.map((row, idx) => ({
      id: row.id || `staff-${idx + 1}`,
      name: row.name,
      shifts: {
        T2: row.shifts.T2,
        T3: row.shifts.T3,
        T4: row.shifts.T4,
        T5: row.shifts.T5,
        T6: row.shifts.T6,
        T7: row.shifts.T7,
        CN: row.shifts.CN,
      },
    })),
    legend: {
      S1: doc.legend?.S1 ?? DEFAULT_SHIFT_LEGEND.S1,
      S2: doc.legend?.S2 ?? DEFAULT_SHIFT_LEGEND.S2,
      S3: doc.legend?.S3 ?? DEFAULT_SHIFT_LEGEND.S3,
      OFF: doc.legend?.OFF ?? DEFAULT_SHIFT_LEGEND.OFF,
    },
    ...(doc.updatedBy ? { updatedBy: doc.updatedBy } : {}),
    ...(doc.updatedAt
      ? {
          updatedAt:
            doc.updatedAt instanceof Date
              ? doc.updatedAt.toISOString()
              : new Date(doc.updatedAt).toISOString(),
        }
      : {}),
  };
}
