import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildScheduleFilename,
  getSchedulePosterDimensions,
} from '@/lib/renderSchedulePoster';
import {
  DEFAULT_WEEKLY_SCHEDULE,
  formatWeekRangeFromMonday,
} from '@/types/schedule';

let savedDoc: Record<string, unknown> | null = null;

vi.mock('@/lib/mongodb', () => ({
  connectDB: vi.fn(async () => ({})),
}));

vi.mock('@/models/WeeklySchedule', async () => {
  const actual = await vi.importActual<typeof import('@/models/WeeklySchedule')>(
    '@/models/WeeklySchedule'
  );
  const MockWeeklySchedule = {
    findOne: vi.fn(() => ({
      lean: async () => savedDoc,
    })),
    findOneAndUpdate: vi.fn(
      (_filter: unknown, update: { $set: Record<string, unknown> }) => ({
        lean: async () => {
          savedDoc = { ...update.$set };
          return savedDoc;
        },
      })
    ),
  };
  return {
    ...actual,
    WeeklySchedule: MockWeeklySchedule,
  };
});

import { GET as scheduleGET, PUT as schedulePUT } from '@/app/api/schedule/route';
import { SESSION_COOKIE_NAME, signSessionToken } from '@/lib/auth';

describe('schedule helpers', () => {
  it('formats same-month and cross-month Monday-Sunday ranges cleanly', () => {
    expect(formatWeekRangeFromMonday(new Date(2026, 11, 21))).toBe(
      'Từ ngày 21 - 27/12'
    );
    expect(formatWeekRangeFromMonday(new Date(2026, 11, 28))).toBe(
      'Từ ngày 28/12 - 03/01'
    );
  });

  it('scales poster height smoothly as more staff rows are added', () => {
    const twoRows = getSchedulePosterDimensions(2);
    const fourRows = getSchedulePosterDimensions(4);
    expect(twoRows.width).toBe(1600);
    expect(fourRows.width).toBe(1600);
    expect(fourRows.height).toBeGreaterThan(twoRows.height);
  });

  it('builds safe ASCII PNG filenames from Vietnamese date strings', () => {
    expect(buildScheduleFilename('Từ ngày 21 - 27/12')).toBe(
      'lich-ca-lam-viec-tu-ngay-21-27-12.png'
    );
  });
});

describe('API /api/schedule', () => {
  let staffCookie = '';

  beforeAll(async () => {
    process.env.AUTH_SECRET = 'unit-test-secret-key-at-least-32-chars!!';
    const token = await signSessionToken('NV001');
    staffCookie = `${SESSION_COOKIE_NAME}=${token}`;
  });

  beforeEach(() => {
    savedDoc = null;
  });

  it('returns 401 when unauthenticated', async () => {
    const res = await scheduleGET(new Request('http://localhost/api/schedule'));
    expect(res.status).toBe(401);
  });

  it('returns default schedule when none saved yet', async () => {
    const res = await scheduleGET(
      new Request('http://localhost/api/schedule', {
        headers: { cookie: staffCookie },
      })
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      schedule: typeof DEFAULT_WEEKLY_SCHEDULE;
      isDefault: boolean;
    };
    expect(data.isDefault).toBe(true);
    expect(data.schedule.rows).toHaveLength(2);
    expect(data.schedule.rows[0]?.name).toBe('Tuyên');
  });

  it('saves and retrieves updated schedule via PUT and GET', async () => {
    const payload = {
      dateRangeText: 'Từ ngày 28/12 - 03/01',
      storeName: 'CPS 141 NVC Cần Thơ',
      rows: [
        {
          id: 'staff-1',
          name: 'Tuyên',
          shifts: {
            T2: 'S1',
            T3: 'S2',
            T4: 'S3',
            T5: 'OFF',
            T6: 'S1',
            T7: 'S2',
            CN: 'S3',
          },
        },
      ],
      legend: DEFAULT_WEEKLY_SCHEDULE.legend,
    };

    const putRes = await schedulePUT(
      new Request('http://localhost/api/schedule', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', cookie: staffCookie },
        body: JSON.stringify(payload),
      })
    );
    expect(putRes.status).toBe(200);
    const putBody = (await putRes.json()) as {
      schedule: { dateRangeText: string; updatedBy?: string };
    };
    expect(putBody.schedule.dateRangeText).toBe('Từ ngày 28/12 - 03/01');
    expect(putBody.schedule.updatedBy).toBe('NV001');

    const getRes = await scheduleGET(
      new Request('http://localhost/api/schedule', {
        headers: { cookie: staffCookie },
      })
    );
    expect(getRes.status).toBe(200);
    const getBody = (await getRes.json()) as {
      isDefault: boolean;
      schedule: { dateRangeText: string; rows: Array<{ name: string }> };
    };
    expect(getBody.isDefault).toBe(false);
    expect(getBody.schedule.dateRangeText).toBe('Từ ngày 28/12 - 03/01');
    expect(getBody.schedule.rows).toHaveLength(1);
  });

  it('rejects invalid shift codes with 400', async () => {
    const putRes = await schedulePUT(
      new Request('http://localhost/api/schedule', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', cookie: staffCookie },
        body: JSON.stringify({
          dateRangeText: 'Từ ngày 21 - 27/12',
          storeName: 'CPS 141 NVC Cần Thơ',
          rows: [
            {
              id: 'staff-1',
              name: 'Tài',
              shifts: {
                T2: 'INVALID',
                T3: 'S1',
                T4: 'S1',
                T5: 'S1',
                T6: 'S1',
                T7: 'S1',
                CN: 'OFF',
              },
            },
          ],
        }),
      })
    );
    expect(putRes.status).toBe(400);
  });
});
